import type { PrismaService } from '../../src/database/prisma.service';
import { adminPrisma, appPrisma } from './setup';

/**
 * Catalog Packages Integration Tests
 *
 * Tests: Packages CRUD with junction sync, individualSum computation,
 * price-vs-sum transparency, empty package validation, RLS isolation, soft-delete.
 * Uses PackagesService directly against the live database.
 */

describe('Catalog — Packages', () => {
  let orgAId: string;
  let orgBId: string;
  let svc1Id: string;
  let svc2Id: string;
  let svc3Id: string;

  let PackagesService: typeof import('../../src/catalog/packages/packages.service').PackagesService;
  let TenantContextService: typeof import('../../src/database/tenant-context.service').TenantContextService;

  beforeAll(async () => {
    const psModule = await import('../../src/catalog/packages/packages.service');
    PackagesService = psModule.PackagesService;

    const tcsModule = await import('../../src/database/tenant-context.service');
    TenantContextService = tcsModule.TenantContextService;

    // Clean up leftovers from previous runs
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM package_services WHERE package_id IN (SELECT id FROM packages WHERE name LIKE 'pkg-test-%')`,
    );
    await adminPrisma.$executeRawUnsafe(`DELETE FROM packages WHERE name LIKE 'pkg-test-%'`);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM service_pricing_variants WHERE service_id IN (SELECT id FROM services WHERE name LIKE 'pkg-test-%')`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM commission_rules WHERE organization_id IN (SELECT id FROM organizations WHERE legal_name LIKE 'pkg-test-%')`,
    );
    await adminPrisma.$executeRawUnsafe(`DELETE FROM services WHERE name LIKE 'pkg-test-%'`);
    await adminPrisma.$executeRawUnsafe(`DELETE FROM categories WHERE name LIKE 'pkg-test-%'`);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM organizations WHERE legal_name LIKE 'pkg-test-%'`,
    );

    // Create test organizations
    const orgA = await adminPrisma.organization.create({
      data: {
        legalName: 'pkg-test-A',
        tradeName: 'PkgTestA',
        documentType: 'CNPJ',
        documentNumber: `${Date.now()}5`.slice(0, 14),
        email: 'a@pkg-test.com',
        subdomain: `pkg-a-${Date.now()}`,
        segment: 'salon',
      },
    });
    orgAId = orgA.id;

    const orgB = await adminPrisma.organization.create({
      data: {
        legalName: 'pkg-test-B',
        tradeName: 'PkgTestB',
        documentType: 'CNPJ',
        documentNumber: `${Date.now()}6`.slice(0, 14),
        email: 'b@pkg-test.com',
        subdomain: `pkg-b-${Date.now()}`,
        segment: 'salon',
      },
    });
    orgBId = orgB.id;

    // Create test category + 3 services for org A
    const cat = await adminPrisma.category.create({
      data: {
        organizationId: orgAId,
        name: 'pkg-test-Cat',
        displayOrder: 0,
      },
    });

    const s1 = await adminPrisma.service.create({
      data: {
        organizationId: orgAId,
        categoryId: cat.id,
        name: 'pkg-test-Svc1',
        basePrice: '50.00',
        defaultDurationMinutes: 30,
        displayOrder: 0,
      },
    });
    svc1Id = s1.id;

    const s2 = await adminPrisma.service.create({
      data: {
        organizationId: orgAId,
        categoryId: cat.id,
        name: 'pkg-test-Svc2',
        basePrice: '80.00',
        defaultDurationMinutes: 60,
        displayOrder: 1,
      },
    });
    svc2Id = s2.id;

    const s3 = await adminPrisma.service.create({
      data: {
        organizationId: orgAId,
        categoryId: cat.id,
        name: 'pkg-test-Svc3',
        basePrice: '60.00',
        defaultDurationMinutes: 45,
        displayOrder: 2,
      },
    });
    svc3Id = s3.id;
  });

  afterAll(async () => {
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM package_services WHERE package_id IN (SELECT id FROM packages WHERE name LIKE 'pkg-test-%')`,
    );
    await adminPrisma.$executeRawUnsafe(`DELETE FROM packages WHERE name LIKE 'pkg-test-%'`);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM service_pricing_variants WHERE service_id IN (SELECT id FROM services WHERE name LIKE 'pkg-test-%')`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM commission_rules WHERE organization_id IN (SELECT id FROM organizations WHERE legal_name LIKE 'pkg-test-%')`,
    );
    await adminPrisma.$executeRawUnsafe(`DELETE FROM services WHERE name LIKE 'pkg-test-%'`);
    await adminPrisma.$executeRawUnsafe(`DELETE FROM categories WHERE name LIKE 'pkg-test-%'`);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM organizations WHERE legal_name LIKE 'pkg-test-%'`,
    );
  });

  function buildService() {
    const prismaService = appPrisma as unknown as PrismaService;
    const tenantCtx = new TenantContextService(prismaService);
    return new PackagesService(tenantCtx);
  }

  // -----------------------------------------------------------------------
  // Test 1: Create package with 3 services (mix of quantities 1, 1, 2)
  // -----------------------------------------------------------------------
  it('1. create package with 3 services and mixed quantities persists all junction rows', async () => {
    const svc = buildService();
    const result = await svc.create(orgAId, {
      name: 'pkg-test-Trio',
      price: '180.00',
      services: [
        { serviceId: svc1Id, quantity: 1 },
        { serviceId: svc2Id, quantity: 1 },
        { serviceId: svc3Id, quantity: 2 },
      ],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.package).not.toBeNull();
    expect(result.package!.name).toBe('pkg-test-Trio');
    expect(result.package!.services).toHaveLength(3);
  });

  // -----------------------------------------------------------------------
  // Test 2: individualSum equals base prices × quantities
  // (50×1 + 80×1 + 60×2 = 50 + 80 + 120 = 250.00)
  // -----------------------------------------------------------------------
  it('2. individualSum is computed correctly from service prices and quantities', async () => {
    const svc = buildService();
    const result = await svc.create(orgAId, {
      name: 'pkg-test-Sum',
      price: '200.00',
      services: [
        { serviceId: svc1Id, quantity: 1 }, // 50.00
        { serviceId: svc2Id, quantity: 1 }, // 80.00
        { serviceId: svc3Id, quantity: 2 }, // 60.00 × 2 = 120.00
      ],
    });

    expect(result.errors).toHaveLength(0);
    // 50 + 80 + 120 = 250
    expect(result.package!.individualSum).toBe('250.00');
  });

  // -----------------------------------------------------------------------
  // Test 3: Package.price can differ from individualSum (D-09)
  // -----------------------------------------------------------------------
  it('3. package price can differ from individualSum (discounted package)', async () => {
    const svc = buildService();
    const result = await svc.create(orgAId, {
      name: 'pkg-test-Discount',
      price: '199.90',  // Discounted vs individualSum
      services: [
        { serviceId: svc1Id, quantity: 1 }, // 50.00
        { serviceId: svc2Id, quantity: 1 }, // 80.00
        { serviceId: svc3Id, quantity: 2 }, // 120.00
        // individualSum = 250.00 but price = 199.90
      ],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.package!.price.toString()).toBe('199.9');  // DB stores as DECIMAL
    expect(result.package!.individualSum).toBe('250.00');
    // Package price (199.90) != individualSum (250.00) — this is the D-09 feature
    expect(result.package!.price.toString()).not.toBe(result.package!.individualSum);
  });

  // -----------------------------------------------------------------------
  // Test 4: Update package replacing service list (3→2)
  // -----------------------------------------------------------------------
  it('4. updatePackage replaces service list atomically (3→2 junction rows)', async () => {
    const svc = buildService();

    // Create with 3 services
    const created = await svc.create(orgAId, {
      name: 'pkg-test-Replace',
      price: '100.00',
      services: [
        { serviceId: svc1Id, quantity: 1 },
        { serviceId: svc2Id, quantity: 1 },
        { serviceId: svc3Id, quantity: 1 },
      ],
    });
    expect(created.errors).toHaveLength(0);
    expect(created.package!.services).toHaveLength(3);

    // Update to 2 services
    const updated = await svc.update(orgAId, {
      id: created.package!.id,
      services: [
        { serviceId: svc1Id, quantity: 1 },
        { serviceId: svc2Id, quantity: 1 },
      ],
    });

    expect(updated.errors).toHaveLength(0);
    expect(updated.package!.services).toHaveLength(2);

    // Verify DB has exactly 2 rows for this package
    const dbRows = await adminPrisma.packageService.findMany({
      where: { packageId: created.package!.id },
    });
    expect(dbRows).toHaveLength(2);
  });

  // -----------------------------------------------------------------------
  // Test 5: Create package with empty services list → PACKAGE_EMPTY
  // -----------------------------------------------------------------------
  it('5. create package with empty services fails with PACKAGE_EMPTY', async () => {
    const svc = buildService();
    const result = await svc.create(orgAId, {
      name: 'pkg-test-Empty',
      price: '0.00',
      services: [],
    });

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].code).toBe('PACKAGE_EMPTY');
    expect(result.package).toBeNull();
  });

  // -----------------------------------------------------------------------
  // Test 6: Create package referencing soft-deleted service → SERVICE_NOT_FOUND
  // -----------------------------------------------------------------------
  it('6. create package referencing soft-deleted service returns SERVICE_NOT_FOUND', async () => {
    const svc = buildService();

    // Create a service and then soft-delete it via adminPrisma
    const deletedSvc = await adminPrisma.service.create({
      data: {
        organizationId: orgAId,
        categoryId: (
          await adminPrisma.category.findFirstOrThrow({
            where: { name: 'pkg-test-Cat' },
          })
        ).id,
        name: 'pkg-test-Deleted-Svc',
        basePrice: '10.00',
        defaultDurationMinutes: 10,
        displayOrder: 99,
        deletedAt: new Date(),
      },
    });

    const result = await svc.create(orgAId, {
      name: 'pkg-test-WithDeleted',
      price: '100.00',
      services: [{ serviceId: deletedSvc.id, quantity: 1 }],
    });

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].code).toBe('SERVICE_NOT_FOUND');
    expect(result.package).toBeNull();
  });

  // -----------------------------------------------------------------------
  // Test 7: RLS — org B cannot read org A's packages
  // -----------------------------------------------------------------------
  it('7. org B sees 0 packages from org A (RLS isolation)', async () => {
    const svc = buildService();

    // Ensure org A has at least one package
    await svc.create(orgAId, {
      name: 'pkg-test-RLS',
      price: '50.00',
      services: [{ serviceId: svc1Id, quantity: 1 }],
    });

    // Query as org B — should return empty
    const orgBPkgs = await svc.list(orgBId);
    const leaked = orgBPkgs.filter((p) => p.name.startsWith('pkg-test-'));
    expect(leaked).toHaveLength(0);
  });

  // -----------------------------------------------------------------------
  // Test 8: softDelete sets deletedAt and removes from listings
  // -----------------------------------------------------------------------
  it('8. softDelete package succeeds and removes it from listings', async () => {
    const svc = buildService();
    const created = await svc.create(orgAId, {
      name: 'pkg-test-Del',
      price: '50.00',
      services: [{ serviceId: svc1Id, quantity: 1 }],
    });
    expect(created.errors).toHaveLength(0);

    const result = await svc.softDelete(orgAId, created.package!.id);
    expect(result.errors).toHaveLength(0);
    expect(result.package!.deletedAt).not.toBeNull();

    // Should not appear in list after soft-delete
    const list = await svc.list(orgAId);
    const found = list.find((p) => p.id === created.package!.id);
    expect(found).toBeUndefined();
  });

  // -----------------------------------------------------------------------
  // Custos e lucro do pacote (custo do serviço + itens de custo)
  // -----------------------------------------------------------------------
  it('9. repasse (comissão) dos serviços + itens de custo calculam custo total, lucro e %', async () => {
    // Svc1: comissão fixa do serviço R$ 20; Svc3: sem regra própria -> padrão 25% do preço cheio (60 -> 15)
    // Regra por profissional (member_service) não entra no custo do pacote.
    await adminPrisma.commissionRule.createMany({
      data: [
        { organizationId: orgAId, scopeType: 'service', serviceId: svc1Id, kind: 'fixed', value: '20' },
        { organizationId: orgAId, scopeType: 'default', kind: 'percentage', value: '25' },
      ],
    });
    const svc = buildService();
    const created = await svc.create(orgAId, {
      name: 'pkg-test-Custos',
      price: '200.00',
      services: [
        { serviceId: svc1Id, quantity: 1 },
        { serviceId: svc3Id, quantity: 2 },
      ],
      costItems: [
        { name: 'Lanche', cost: '30' },
        { name: ' Champagne ', cost: '9.99' },
      ],
    });
    expect(created.errors).toHaveLength(0);
    const p = created.package as unknown as {
      totalCost: string;
      profit: string;
      profitPercent: string;
      costItems: Array<{ name: string; cost: string; displayOrder: number }>;
      services: Array<{ serviceId: string; professionalCost: string; hasCommissionRule: boolean }>;
    };
    // 20 + 15×2 + 30 + 9.99 = 89.99
    expect(p.totalCost).toBe('89.99');
    expect(p.profit).toBe('110.01');
    expect(p.profitPercent).toBe('55.01');
    expect(p.services.map((l) => [l.serviceId, l.professionalCost, l.hasCommissionRule])).toEqual([
      [svc1Id, '20.00', true],
      [svc3Id, '30.00', true],
    ]);
    expect(p.costItems.map((c) => [c.name, c.cost, c.displayOrder])).toEqual([
      ['Lanche', '30.00', 0],
      ['Champagne', '9.99', 1],
    ]);
  });

  it('10. update substitui itens de custo; lista vazia limpa; omitido mantém', async () => {
    const svc = buildService();
    const created = await svc.create(orgAId, {
      name: 'pkg-test-CustosUpd',
      price: '100.00',
      services: [{ serviceId: svc2Id, quantity: 1 }],
      costItems: [{ name: 'Assistente', cost: '50' }],
    });
    const id = created.package!.id as string;

    const keep = await svc.update(orgAId, { id, name: 'pkg-test-CustosUpd2' });
    expect((keep.package as unknown as { costItems: unknown[] }).costItems).toHaveLength(1);

    const replaced = await svc.update(orgAId, {
      id,
      costItems: [
        { name: 'Lanche', cost: '10' },
        { name: 'Champagne', cost: '5' },
      ],
    });
    const rp = replaced.package as unknown as { costItems: unknown[]; totalCost: string };
    expect(rp.costItems).toHaveLength(2);
    // Svc2 herda a regra padrão do teste 9 (25% de 80 = 20) + 10 + 5
    expect(rp.totalCost).toBe('35.00');

    const cleared = await svc.update(orgAId, { id, costItems: [] });
    expect((cleared.package as unknown as { costItems: unknown[] }).costItems).toHaveLength(0);
  });

  it('11. item de custo inválido retorna INVALID_COST_ITEM e não grava nada', async () => {
    const svc = buildService();
    const bad = await svc.create(orgAId, {
      name: 'pkg-test-CustoRuim',
      price: '100.00',
      services: [{ serviceId: svc2Id, quantity: 1 }],
      costItems: [{ name: '   ', cost: '10' }],
    });
    expect(bad.errors[0].code).toBe('INVALID_COST_ITEM');
    const list = await svc.list(orgAId);
    expect(list.find((p) => p.name === 'pkg-test-CustoRuim')).toBeUndefined();
  });

  it('12. itens de custo de A não aparecem para B (RLS)', async () => {
    const countAs = (orgId: string) =>
      appPrisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.current_organization', '${orgId}', true)`);
        const rows = await tx.$queryRawUnsafe<Array<{ n: bigint }>>(
          `SELECT count(*)::bigint AS n FROM package_cost_items`,
        );
        return Number(rows[0].n);
      });
    expect(await countAs(orgAId)).toBeGreaterThan(0);
    expect(await countAs(orgBId)).toBe(0);
  });

  it('13. descrição para contrato: cria, atualiza, mantém quando omitida e limpa com null', async () => {
    const svc = buildService();
    const created = await svc.create(orgAId, {
      name: 'pkg-test-Contrato',
      price: '100.00',
      contractDescription: '  Maquiagem e penteado  ',
      services: [{ serviceId: svc1Id, quantity: 1 }],
    });
    expect(created.errors).toHaveLength(0);
    expect(created.package!.contractDescription).toBe('Maquiagem e penteado');

    const kept = await svc.update(orgAId, { id: created.package!.id, name: 'pkg-test-Contrato' });
    expect(kept.package!.contractDescription).toBe('Maquiagem e penteado');

    const changed = await svc.update(orgAId, {
      id: created.package!.id,
      contractDescription: 'Novo texto',
    });
    expect(changed.package!.contractDescription).toBe('Novo texto');

    const cleared = await svc.update(orgAId, {
      id: created.package!.id,
      contractDescription: null,
    });
    expect(cleared.package!.contractDescription).toBeNull();
  });

  it('14. descrição para contrato com 2001 caracteres é rejeitada', async () => {
    const svc = buildService();
    const r = await svc.create(orgAId, {
      name: 'pkg-test-DescLonga',
      price: '100.00',
      contractDescription: 'a'.repeat(2001),
      services: [{ serviceId: svc1Id, quantity: 1 }],
    });
    expect(r.errors[0].field).toBe('contractDescription');
    expect(r.package).toBeNull();
  });

  it('15. "Inclui teste" por serviço: grava, devolve e o update recria com o valor enviado (261108-n2o)', async () => {
    const svc = buildService();
    const created = await svc.create(orgAId, {
      name: 'pkg-test-TesteIncluso',
      price: '300.00',
      services: [
        { serviceId: svc1Id, quantity: 1, includesTrial: true },
        { serviceId: svc2Id, quantity: 1 },
      ],
    });
    expect(created.errors).toHaveLength(0);
    const flags = (p: typeof created.package) =>
      Object.fromEntries(
        (p!.services as Array<{ serviceId: string; includesTrial: boolean }>).map((s) => [
          s.serviceId,
          s.includesTrial,
        ]),
      );
    expect(flags(created.package)).toEqual({ [svc1Id]: true, [svc2Id]: false });

    // update sem services mantém as marcas
    const kept = await svc.update(orgAId, { id: created.package!.id, name: 'pkg-test-TesteIncluso2' });
    expect(flags(kept.package)).toEqual({ [svc1Id]: true, [svc2Id]: false });

    // update com services recria as linhas com o valor enviado (omitido = false)
    const updated = await svc.update(orgAId, {
      id: created.package!.id,
      services: [
        { serviceId: svc1Id, quantity: 1 },
        { serviceId: svc2Id, quantity: 1, includesTrial: true },
      ],
    });
    expect(updated.errors).toHaveLength(0);
    expect(flags(updated.package)).toEqual({ [svc1Id]: false, [svc2Id]: true });
  });

  it('16. público do pacote: grava, mantém quando omitido, limpa com null e recusa inválido (261217-pub)', async () => {
    const svc = buildService();
    const created = await svc.create(orgAId, {
      name: 'pkg-test-Publico',
      price: '300.00',
      audience: 'noiva',
      services: [{ serviceId: svc1Id, quantity: 1 }],
    });
    expect(created.errors).toHaveLength(0);
    expect((created.package as { audience?: string | null }).audience).toBe('noiva');

    // sem pacote antigo nenhum: quem já existia nasce sem público
    const semPublico = await svc.create(orgAId, {
      name: 'pkg-test-SemPublico',
      price: '100.00',
      services: [{ serviceId: svc1Id, quantity: 1 }],
    });
    expect((semPublico.package as { audience?: string | null }).audience).toBeNull();

    const id = created.package!.id;
    // omitido mantém
    const mantido = await svc.update(orgAId, { id, name: 'pkg-test-Publico2' });
    expect((mantido.package as { audience?: string | null }).audience).toBe('noiva');

    // troca
    const trocado = await svc.update(orgAId, { id, audience: 'debutante' });
    expect((trocado.package as { audience?: string | null }).audience).toBe('debutante');

    // null limpa
    const limpo = await svc.update(orgAId, { id, audience: null });
    expect((limpo.package as { audience?: string | null }).audience).toBeNull();

    // valor fora da lista não grava nada
    const ruim = await svc.update(orgAId, { id, audience: 'madrinha' });
    expect(ruim.errors[0]).toMatchObject({ code: 'INVALID_AUDIENCE', field: 'audience' });
    expect(ruim.package).toBeNull();
    const depois = await adminPrisma.$queryRawUnsafe<Array<{ audience: string | null }>>(
      `SELECT audience FROM packages WHERE id = '${id}'::uuid`,
    );
    expect(depois[0].audience).toBeNull();
  });
});
