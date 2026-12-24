import type { TenantPrismaClient } from '../database/types';
import { normalizeCpf, validateCpf } from '../clients/cpf.util';
import { BridalError } from './bridal-errors';

export interface BridalPersonRef {
  clientId?: string | null;
  newClient?: {
    fullName: string;
    phone?: string | null;
    phone2?: string | null;
    phone3?: string | null;
    cpf?: string | null;
    rg?: string | null;
    email?: string | null;
    address?: string | null;
    postalCode?: string | null;
  } | null;
}

/** Resolve o cliente de uma pessoa do grupo: existente ativo ou cliente mínima (nome + telefone). */
export async function resolvePersonClientTx(
  tx: TenantPrismaClient,
  orgId: string,
  person: BridalPersonRef,
): Promise<string> {
  const hasClient = !!person.clientId;
  const hasNew = !!person.newClient;
  if (hasClient === hasNew) {
    throw new BridalError(
      'CLIENT_REQUIRED',
      'Escolha uma cliente ou cadastre uma nova.',
      'clientId',
    );
  }
  if (person.clientId) {
    const found = await tx.client.findFirst({
      where: { id: person.clientId, deletedAt: null },
      select: { id: true },
    });
    if (!found) {
      throw new BridalError('CLIENT_NOT_FOUND', 'Cliente não encontrada.', 'clientId');
    }
    return found.id;
  }
  const nc = person.newClient!;
  const fullName = nc.fullName?.trim() ?? '';
  if (fullName.length < 2 || fullName.length > 255) {
    throw new BridalError('INVALID_NAME', 'Informe o nome da cliente.', 'newClient.fullName');
  }
  // A ficha inteira vem do próprio formulário do contrato: são os campos que o contrato
  // imprime na tabela da contratante, e CPF, endereço e Celular 2 ainda travam a geração
  // do link (D-09). Todos opcionais: o contrato nasce rascunho e a pendência fica visível
  // na tela dele.
  const text = (v: string | null | undefined, max: number, field: string): string | null => {
    const t = v?.trim() || null;
    if (t && t.length > max) {
      throw new BridalError('INVALID_FIELD', 'Valor muito longo.', `newClient.${field}`);
    }
    return t;
  };
  const phone = text(nc.phone, 30, 'phone');
  const phone2 = text(nc.phone2, 30, 'phone2');
  const phone3 = text(nc.phone3, 30, 'phone3');
  const rg = text(nc.rg, 20, 'rg');
  const email = text(nc.email, 255, 'email');
  const address = text(nc.address, 1000, 'address');
  const postalCode = text(nc.postalCode, 9, 'postalCode');
  const cpfRaw = nc.cpf?.trim() || null;
  if (cpfRaw && !validateCpf(cpfRaw)) {
    throw new BridalError('INVALID_CPF', 'CPF inválido.', 'newClient.cpf');
  }
  const cpf = cpfRaw ? normalizeCpf(cpfRaw) : null;
  const created = await tx.client.create({
    data: {
      organizationId: orgId,
      fullName,
      phone,
      phone2,
      phone3,
      cpf,
      rg,
      email,
      address,
      postalCode,
    },
    select: { id: true },
  });
  return created.id;
}
