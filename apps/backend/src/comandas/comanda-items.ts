import type { Prisma } from '@prisma/client';
import { isAssistantRole } from '../identity/assistant-role';
import { fromCents, splitProportional, toCents } from '../common/money';
import type { TenantPrismaClient } from '../database/types';
import {
  loadCostContext,
  professionalCostCents,
  type CostContext,
} from '../catalog/catalog-costs';
import { professionalServesCategory } from '../identity/member-categories';
import {
  computeDiscountShares,
  isDiscountEligible,
  type DiscountDef,
  type DiscountType,
} from './comanda-discount';

/** Erro de regra de negócio da comanda; lançado dentro da transação (ROLLBACK) e traduzido fora. */
export class ComandaError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly field: string | null = null,
  ) {
    super(message);
  }
}

export function mapComandaError(
  e: unknown,
): { code: string; message: string; field: string | null } | null {
  if (e instanceof ComandaError) {
    return { code: e.code, message: e.message, field: e.field };
  }
  return null;
}

/** Rateio do preço do pacote proporcional ao preço cheio de cada unidade (soma exata). */
export function prorateUnits(
  listUnitCents: number[],
  packagePriceCents: number,
): number[] {
  return splitProportional(listUnitCents, packagePriceCents);
}

/** Unidade de serviço de um pacote, para o rateio do preço do pacote. */
export type PackageUnit = {
  listCents: number;
  service: {
    id: string;
    categoryId: string | null;
    basePrice: Prisma.Decimal | string | number;
  };
};

/**
 * Pesos do rateio do pacote, nesta ordem:
 * 1. preço cheio de cada unidade (se algum serviço tem preço avulso);
 * 2. repasse à profissional (regra de comissão), quando todos têm preço 0;
 * 3. divisão igual, quando o repasse também é 0 em todas as unidades.
 */
export function packageUnitWeights(
  units: PackageUnit[],
  ctx: CostContext | null,
): number[] {
  if (units.length === 0) return [];
  if (units.reduce((acc, u) => acc + u.listCents, 0) > 0) {
    return units.map((u) => u.listCents);
  }
  if (ctx) {
    const costs = units.map(
      (u) => professionalCostCents(ctx, { quantity: 1, service: u.service }).cents,
    );
    if (costs.reduce((acc, c) => acc + c, 0) > 0) return costs;
  }
  return units.map(() => 1);
}

/**
 * Rateio do preço do pacote entre as unidades (soma exata). Só consulta as
 * regras de comissão quando nenhum serviço tem preço avulso.
 */
export async function prorateServiceUnits(
  tx: TenantPrismaClient,
  units: PackageUnit[],
  packagePriceCents: number,
): Promise<number[]> {
  const needsCtx =
    units.length > 0 && units.reduce((acc, u) => acc + u.listCents, 0) === 0;
  const ctx = needsCtx ? await loadCostContext(tx) : null;
  return splitProportional(packageUnitWeights(units, ctx), packagePriceCents);
}

type ItemInput = Prisma.ComandaItemUncheckedCreateInput;

async function requireProfessional(
  tx: TenantPrismaClient,
  professionalId: string,
) {
  const pro = await tx.member.findFirst({
    where: {
      id: professionalId,
      status: 'active',
      isProfessional: true,
      deletedAt: null,
    },
    select: { id: true, displayName: true, role: { select: { name: true } } },
  });
  if (!pro) {
    throw new ComandaError(
      'PROFESSIONAL_NOT_FOUND',
      'Profissional não encontrado.',
      'professionalId',
    );
  }
  if (isAssistantRole(pro.role?.name)) {
    throw new ComandaError(
      'PROFESSIONAL_IS_ASSISTANT',
      `${pro.displayName} é assistente de noiva/debutante: não entra em item de comanda e recebe só a diária.`,
      'professionalId',
    );
  }
}

async function loadServiceForItem(
  tx: TenantPrismaClient,
  a: {
    serviceId: string;
    serviceVariantId?: string | null;
    professionalId: string;
  },
) {
  await requireProfessional(tx, a.professionalId);
  const service = await tx.service.findFirst({
    where: { id: a.serviceId, deletedAt: null },
    select: { id: true, name: true, basePrice: true, categoryId: true },
  });
  if (!service) {
    throw new ComandaError(
      'SERVICE_NOT_FOUND',
      'Serviço não encontrado.',
      'serviceId',
    );
  }
  if (!(await professionalServesCategory(tx, a.professionalId, service.categoryId))) {
    throw new ComandaError(
      'PROFESSIONAL_DOES_NOT_SERVE_CATEGORY',
      'Este profissional não atende a categoria do serviço.',
      'professionalId',
    );
  }
  let variant: { id: string; name: string; price: Prisma.Decimal } | null = null;
  if (a.serviceVariantId) {
    variant = await tx.servicePricingVariant.findFirst({
      where: { id: a.serviceVariantId, serviceId: service.id },
      select: { id: true, name: true, price: true },
    });
    if (!variant) {
      throw new ComandaError(
        'VARIANT_NOT_FOUND',
        'Variação de preço não encontrada para este serviço.',
        'serviceVariantId',
      );
    }
  }
  const listCents = toCents(variant ? variant.price : service.basePrice);
  return { service, variant, listCents };
}

const snapshotName = (name: string, variantName?: string) =>
  variantName ? `${name} — ${variantName}` : name;

/** Item de serviço com preço-snapshot (variante ?? preço base). */
export async function buildServiceItem(
  tx: TenantPrismaClient,
  a: {
    orgId: string;
    comandaId: string;
    serviceId: string;
    serviceVariantId?: string | null;
    professionalId: string;
    quantity: number;
    appointmentId?: string | null;
    createdBy: string;
  },
): Promise<ItemInput> {
  const { service, variant, listCents } = await loadServiceForItem(tx, a);
  return {
    organizationId: a.orgId,
    comandaId: a.comandaId,
    kind: 'service',
    serviceId: service.id,
    serviceVariantId: variant?.id ?? null,
    appointmentId: a.appointmentId ?? null,
    professionalId: a.professionalId,
    nameSnapshot: snapshotName(service.name, variant?.name),
    quantity: a.quantity,
    listUnitPrice: fromCents(listCents),
    unitPrice: fromCents(listCents),
    total: fromCents(listCents * a.quantity),
    createdBy: a.createdBy,
  };
}

/** Item de produto (preço de venda). Estoque só baixa no fechamento (D-21). */
export async function buildProductItem(
  tx: TenantPrismaClient,
  a: {
    orgId: string;
    comandaId: string;
    productId: string;
    professionalId: string;
    quantity: number;
    createdBy: string;
  },
): Promise<ItemInput> {
  const product = await tx.product.findFirst({
    where: { id: a.productId, deletedAt: null },
    select: { id: true, name: true, salePrice: true },
  });
  if (!product) {
    throw new ComandaError(
      'PRODUCT_NOT_FOUND',
      'Produto não encontrado.',
      'productId',
    );
  }
  const seller = await tx.member.findFirst({
    where: { id: a.professionalId, status: 'active', deletedAt: null },
    select: { id: true },
  });
  if (!seller) {
    throw new ComandaError(
      'MEMBER_NOT_FOUND',
      'Vendedor não encontrado.',
      'professionalId',
    );
  }
  const unit = toCents(product.salePrice);
  return {
    organizationId: a.orgId,
    comandaId: a.comandaId,
    kind: 'product',
    productId: product.id,
    professionalId: a.professionalId,
    nameSnapshot: product.name,
    quantity: a.quantity,
    listUnitPrice: fromCents(unit),
    unitPrice: fromCents(unit),
    total: fromCents(unit * a.quantity),
    createdBy: a.createdBy,
  };
}

/**
 * Pacote -> 1 item (quantity 1) por UNIDADE de cada serviço do pacote.
 * D-23: `listUnitPrice` guarda o preço cheio do serviço (base da comissão);
 * `unitPrice`/`total` guardam a parte rateada cobrada do cliente.
 */
export async function expandPackageItems(
  tx: TenantPrismaClient,
  a: {
    orgId: string;
    comandaId: string;
    packageId: string;
    assignments: {
      serviceId: string;
      professionalId: string;
      serviceVariantId?: string | null;
      appointmentId?: string | null;
    }[];
    createdBy: string;
  },
): Promise<ItemInput[]> {
  const pkg = await tx.package.findFirst({
    where: { id: a.packageId, deletedAt: null },
    select: {
      id: true,
      name: true,
      price: true,
      services: {
        select: { serviceId: true, quantity: true },
        orderBy: { displayOrder: 'asc' },
      },
    },
  });
  if (!pkg) {
    throw new ComandaError(
      'PACKAGE_NOT_FOUND',
      'Pacote não encontrado.',
      'packageId',
    );
  }
  const bySvc = new Map(a.assignments.map((x) => [x.serviceId, x]));
  const units: {
    assignment: (typeof a.assignments)[number];
    built: Awaited<ReturnType<typeof loadServiceForItem>>;
  }[] = [];
  for (const line of pkg.services) {
    const assignment = bySvc.get(line.serviceId);
    if (!assignment) {
      throw new ComandaError(
        'MISSING_ASSIGNMENT',
        'Informe o profissional de cada serviço do pacote.',
        'assignments',
      );
    }
    const built = await loadServiceForItem(tx, assignment);
    for (let i = 0; i < line.quantity; i++) units.push({ assignment, built });
  }
  const charged = await prorateServiceUnits(
    tx,
    units.map((u) => ({ listCents: u.built.listCents, service: u.built.service })),
    toCents(pkg.price),
  );
  return units.map((u, i) => ({
    organizationId: a.orgId,
    comandaId: a.comandaId,
    kind: 'service',
    serviceId: u.built.service.id,
    serviceVariantId: u.built.variant?.id ?? null,
    packageId: pkg.id,
    appointmentId: u.assignment.appointmentId ?? null,
    professionalId: u.assignment.professionalId,
    nameSnapshot: `${u.built.service.name} (${pkg.name})`,
    quantity: 1,
    listUnitPrice: fromCents(u.built.listCents),
    unitPrice: fromCents(charged[i]),
    total: fromCents(charged[i]),
    createdBy: a.createdBy,
  }));
}

/** comandas.total = soma dos totais dos itens. */
// Fase 12.1: funil único — reaplica o desconto da comanda (D-01) antes de somar o total.
export async function recalcComandaTotal(
  tx: TenantPrismaClient,
  comandaId: string,
): Promise<void> {
  const head = await tx.$queryRaw<
    {
      discount_type: string | null;
      discount_value: Prisma.Decimal | null;
      has_item_discount: boolean;
    }[]
  >`
    SELECT discount_type, discount_value,
           EXISTS (SELECT 1 FROM comanda_items
                    WHERE comanda_id = ${comandaId}::uuid AND discount_amount > 0) AS has_item_discount
      FROM comandas
     WHERE id = ${comandaId}::uuid`;
  const h = head?.[0];
  if (h && (h.discount_type !== null || h.has_item_discount)) {
    const items = await tx.comandaItem.findMany({
      where: { comandaId },
      select: {
        id: true,
        kind: true,
        contractId: true,
        appointmentId: true,
        packageId: true,
        unitPrice: true,
        quantity: true,
        discountAmount: true,
        total: true,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const def: DiscountDef | null =
      h.discount_type !== null && h.discount_value !== null
        ? {
            type: h.discount_type as DiscountType,
            value: fromCents(toCents(h.discount_value)),
          }
        : null;
    const { shares } = computeDiscountShares(
      items.map((i) => ({
        id: i.id,
        grossCents: toCents(i.unitPrice) * i.quantity,
        eligible: isDiscountEligible(i),
      })),
      def,
    );
    for (const i of items) {
      const share = shares.get(i.id) ?? 0;
      const gross = toCents(i.unitPrice) * i.quantity;
      if (
        toCents(i.discountAmount) !== share ||
        toCents(i.total) !== gross - share
      ) {
        await tx.comandaItem.update({
          where: { id: i.id },
          data: {
            discountAmount: fromCents(share),
            total: fromCents(gross - share),
          },
        });
      }
    }
  }
  await tx.$executeRaw`
    UPDATE comandas
       SET total = COALESCE((SELECT SUM(total) FROM comanda_items WHERE comanda_id = ${comandaId}::uuid), 0),
           updated_at = now()
     WHERE id = ${comandaId}::uuid`;
}
