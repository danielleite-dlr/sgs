import { describe, it, expect } from 'vitest';
import {
  contractorDraftErrors,
  contractorFieldError,
  contractorFieldFilled,
  contractorPatch,
  type ContractorDraft,
} from '../lib/contractor-edit';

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

describe('contractorFieldError (261222-cpf)', () => {
  it('CPF com dígito verificador errado é inválido', () => {
    // o caso que apareceu na tela: a base é 473.444.578, mas os dígitos certos são 81 — foram digitados invertidos
    expect(contractorFieldError('cpf', '473.444.578-18')).toBe(
      'CPF inválido. Verifique os números.',
    );
    expect(contractorFieldError('cpf', '473.444.578-81')).toBeNull();
  });

  it('CPF válido passa com ou sem máscara', () => {
    expect(contractorFieldError('cpf', '529.982.247-25')).toBeNull();
    expect(contractorFieldError('cpf', '52998224725')).toBeNull();
  });

  it('campo vazio não é erro — vazio quer dizer "não mexi nisso"', () => {
    expect(contractorFieldError('cpf', '')).toBeNull();
    expect(contractorFieldError('postalCode', '   ')).toBeNull();
  });

  it('CEP, RG e celulares 2 e 3 seguem a regra do backend', () => {
    expect(contractorFieldError('postalCode', '06010-010')).toBeNull();
    expect(contractorFieldError('postalCode', '0601')).toBe('CEP inválido.');
    expect(contractorFieldError('rg', '12.345.678-9')).toBeNull();
    expect(contractorFieldError('rg', '123')).toBe('RG inválido.');
    expect(contractorFieldError('phone2', '(11) 99999-9999')).toBeNull();
    expect(contractorFieldError('phone2', '119')).toBe('Telefone inválido.');
  });

  it('celular 1, e-mail, nome e endereço ficam de fora: o backend não valida formato', () => {
    expect(contractorFieldError('phone', '119')).toBeNull();
    expect(contractorFieldError('email', 'não é e-mail')).toBeNull();
    expect(contractorFieldError('fullName', 'A')).toBeNull();
    expect(contractorFieldError('address', 'x')).toBeNull();
  });
});

describe('contractorFieldFilled (261222-cpf)', () => {
  it('CPF só conta como completo com os 11 dígitos', () => {
    expect(contractorFieldFilled('cpf', '473.444')).toBe(false);
    expect(contractorFieldFilled('cpf', '473.444.578-18')).toBe(true);
  });

  it('campos sem tamanho fixo nunca acusam durante a digitação', () => {
    expect(contractorFieldFilled('rg', '123')).toBe(false);
    expect(contractorFieldFilled('email', 'a@b')).toBe(false);
  });
});

describe('contractorDraftErrors e o skip do patch (261222-cpf)', () => {
  it('junta os erros por campo', () => {
    const draft = { ...EMPTY, cpf: '473.444.578-18', postalCode: '0601' };
    expect(contractorDraftErrors(draft)).toEqual({
      cpf: 'CPF inválido. Verifique os números.',
      postalCode: 'CEP inválido.',
    });
  });

  it('skip deixa o campo errado fora do patch, para a prévia não quebrar', () => {
    const original = { ...EMPTY, cpf: '529.982.247-25', rg: '' };
    const draft = { ...original, cpf: '473.444.578-18', rg: '12.345.678-9' };
    expect(contractorPatch(draft, original, ['cpf'])).toEqual({ rg: '12.345.678-9' });
    // sem skip, o patch leva tudo — é o que o salvar usa
    expect(contractorPatch(draft, original)).toEqual({
      cpf: '47344457818',
      rg: '12.345.678-9',
    });
  });
});
