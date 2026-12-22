import { formatCpf, unformatCpf, validateCpf } from '@/features/clients/utils/cpf';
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
 *
 * `skip` existe para a prévia: enquanto um campo está inválido, ela segue sendo gerada
 * com o valor que já está na ficha, em vez de morrer num erro do servidor a cada tecla.
 * O save não passa `skip` — e está bloqueado enquanto houver erro.
 */
export function contractorPatch(
  draft: ContractorDraft,
  original: ContractorDraft,
  skip: readonly ContractorField[] = [],
): ContractContractorDraft | null {
  const patch: ContractContractorDraft = {};
  let changed = false;
  for (const { field } of CONTRACTOR_EDIT_FIELDS) {
    if (skip.includes(field)) continue;
    const now = draft[field].trim();
    if (now === original[field].trim()) continue;
    changed = true;
    // o CPF viaja só com os dígitos; o resto vai como está na tela
    patch[field] = field === 'cpf' ? unformatCpf(now) : now;
  }
  return changed ? patch : null;
}

/**
 * Mesmas regras do backend (`client-tx.ts: validateClientFields`). Campo vazio não é
 * erro: vazio quer dizer "mantém o que está na ficha" no caso do nome, e "limpa" nos
 * demais — quem recusa isso é outra regra, não o formato.
 *
 * O celular 1 fica de fora de propósito: o backend não o valida, e marcar em vermelho um
 * valor que o servidor aceita seria inventar regra na interface.
 */
export function contractorFieldError(field: ContractorField, value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (field === 'cpf') return validateCpf(v) ? null : 'CPF inválido. Verifique os números.';
  if (field === 'rg') return /^[0-9Xx.\-\s]{5,20}$/.test(v) ? null : 'RG inválido.';
  if (field === 'postalCode') return /^\d{5}-?\d{3}$/.test(v) ? null : 'CEP inválido.';
  if (field === 'phone2' || field === 'phone3') {
    return /^[\d\s()+-]{8,30}$/.test(v) ? null : 'Telefone inválido.';
  }
  return null;
}

/** Todos os erros do formulário, por campo. Vazio = nada a corrigir. */
export function contractorDraftErrors(
  draft: ContractorDraft,
): Partial<Record<ContractorField, string>> {
  const errors: Partial<Record<ContractorField, string>> = {};
  for (const { field } of CONTRACTOR_EDIT_FIELDS) {
    const e = contractorFieldError(field, draft[field]);
    if (e) errors[field] = e;
  }
  return errors;
}

/**
 * O valor já chegou ao tamanho que a máscara permite? Só então o erro aparece enquanto se
 * digita — senão o campo ficaria vermelho já no primeiro dígito do CPF. Antes disso o
 * erro só aparece quando a pessoa sai do campo.
 */
export function contractorFieldFilled(field: ContractorField, value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (field === 'cpf') return digits.length >= 11;
  if (field === 'postalCode') return digits.length >= 8;
  if (field === 'phone2' || field === 'phone3') return digits.length >= 10;
  return false;
}
