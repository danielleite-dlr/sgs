import { formatCpf, unformatCpf } from '@/features/clients/utils/cpf';
import { maskCep, maskRg } from '@/features/clients/utils/masks';
import { maskBrPhone } from '@/features/identity/member-validation';
import type { ClientData } from '@/features/clients/api/clients.api';
import type { ContractContractorDraft } from './contract-preview';

/**
 * Bloco "Dados da contratante" do modal de edição do contrato (261222-edc).
 *
 * Os dados moram na ficha da cliente — o contrato lê de lá na hora de renderizar. Aqui
 * o formulário só os edita; quem grava é o `updateContract`, na mesma transação da nova
 * versão, para a correção e o contrato novo nunca saírem de passo.
 */

export type ContractorField =
  | 'fullName'
  | 'cpf'
  | 'rg'
  | 'address'
  | 'postalCode'
  | 'email'
  | 'phone'
  | 'phone2'
  | 'phone3';

export type ContractorDraft = Record<ContractorField, string>;

/** Ordem e rótulos do formulário; `wide` ocupa a linha inteira. */
export const CONTRACTOR_EDIT_FIELDS: {
  field: ContractorField;
  label: string;
  wide?: boolean;
  inputMode?: 'numeric' | 'email' | 'tel';
  autoComplete?: string;
}[] = [
  { field: 'fullName', label: 'Nome completo', wide: true, autoComplete: 'name' },
  { field: 'cpf', label: 'CPF', inputMode: 'numeric' },
  { field: 'rg', label: 'RG', inputMode: 'numeric' },
  { field: 'address', label: 'Endereço', wide: true, autoComplete: 'street-address' },
  { field: 'postalCode', label: 'CEP', inputMode: 'numeric' },
  { field: 'email', label: 'E-mail', inputMode: 'email', autoComplete: 'email' },
  { field: 'phone', label: 'Celular 1', inputMode: 'tel' },
  { field: 'phone2', label: 'Celular 2', inputMode: 'tel' },
  { field: 'phone3', label: 'Celular 3', inputMode: 'tel' },
];

const EMPTY: ContractorDraft = {
  fullName: '',
  cpf: '',
  rg: '',
  address: '',
  postalCode: '',
  email: '',
  phone: '',
  phone2: '',
  phone3: '',
};

/** Máscara de digitação por campo (as mesmas da ficha da cliente). */
export function maskContractorValue(field: ContractorField, raw: string): string {
  if (field === 'cpf') return formatCpf(raw);
  if (field === 'rg') return maskRg(raw);
  if (field === 'postalCode') return maskCep(raw);
  if (field === 'phone' || field === 'phone2' || field === 'phone3') return maskBrPhone(raw);
  return raw;
}

/** Ficha carregada → formulário, já mascarado. */
export function contractorDraftFrom(c: ClientData | null | undefined): ContractorDraft {
  if (!c) return { ...EMPTY };
  const draft = { ...EMPTY };
  for (const { field } of CONTRACTOR_EDIT_FIELDS) {
    draft[field] = maskContractorValue(field, c[field] ?? '');
  }
  return draft;
}

/**
 * Só o que a pessoa mudou vai ao backend (campo ausente = mantém). Devolve null quando
 * nada mudou, para uma edição de valores não tocar na ficha.
 */
export function contractorPatch(
  draft: ContractorDraft,
  original: ContractorDraft,
): ContractContractorDraft | null {
  const patch: ContractContractorDraft = {};
  let changed = false;
  for (const { field } of CONTRACTOR_EDIT_FIELDS) {
    const now = draft[field].trim();
    if (now === original[field].trim()) continue;
    changed = true;
    // o CPF viaja só com os dígitos; o resto vai como está na tela
    patch[field] = field === 'cpf' ? unformatCpf(now) : now;
  }
  return changed ? patch : null;
}
