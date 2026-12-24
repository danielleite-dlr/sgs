import { normalizeBrPhone } from '@/features/identity/member-validation';
import { unformatCpf } from '@/features/clients/utils/cpf';
import type { ContractorField } from './contractor-edit';
import type { BridalPersonInput } from '../api/bridal.api';

/**
 * O resto da ficha da contratante, pedido já na criação do contrato: são os campos que o
 * contrato imprime na tabela da contratante, e três deles (CPF, endereço, Celular 2)
 * travam a geração do link de assinatura (D-09). Nome e Celular 1 ficam de fora porque
 * já são os campos que toda pessoa do grupo tem.
 */
export type ContractorExtraField = Exclude<ContractorField, 'fullName' | 'phone'>;
export type ContractorExtra = Partial<Record<ContractorExtraField, string>>;

export interface PersonDraft {
  mode: 'existing' | 'new';
  clientId: string;
  clientName: string;
  newName: string;
  newPhone: string;
  /** Só preenchido onde a pessoa é a contratante (formulário de novo contrato). */
  contractorExtra: ContractorExtra;
  relationLabel: string;
  coveredByContract: boolean;
  services: { serviceId: string; purpose: 'event' | 'trial' }[];
}

export function emptyPerson(isBride: boolean): PersonDraft {
  return {
    mode: 'new',
    clientId: '',
    clientName: '',
    newName: '',
    newPhone: '',
    contractorExtra: {},
    relationLabel: '',
    coveredByContract: isBride, // D-06/D-07: noiva incluída, acompanhantes avulsas por padrão
    services: [],
  };
}

export type PersonResult = { ok: true; input: BridalPersonInput } | { ok: false; error: string };

export function buildPersonInput(p: PersonDraft, label: string): PersonResult {
  const base: BridalPersonInput = {
    coveredByContract: p.coveredByContract,
    services: p.services.map((s) => ({ serviceId: s.serviceId, purpose: s.purpose })),
  };
  const relation = p.relationLabel.trim();
  if (relation) base.relationLabel = relation;
  if (p.mode === 'existing') {
    if (!p.clientId) return { ok: false, error: `${label}: escolha a cliente.` };
    return { ok: true, input: { ...base, clientId: p.clientId } };
  }
  const fullName = p.newName.trim();
  if (fullName.length < 2) return { ok: false, error: `${label}: informe o nome.` };
  const phoneRaw = p.newPhone.trim();
  let phone: string | undefined;
  if (phoneRaw) {
    const normalized = normalizeBrPhone(phoneRaw);
    if (!normalized) return { ok: false, error: `${label}: telefone inválido (use DDD).` };
    phone = normalized;
  }
  // O CPF viaja só com os dígitos, como no diálogo de completar dados; o resto vai como
  // está na tela. Campo vazio não é enviado.
  const extra: Record<string, string> = {};
  for (const [field, raw] of Object.entries(p.contractorExtra)) {
    const v = raw?.trim();
    if (!v) continue;
    extra[field] = field === 'cpf' ? unformatCpf(v) : v;
  }
  return {
    ok: true,
    input: { ...base, newClient: { fullName, ...(phone ? { phone } : {}), ...extra } },
  };
}
