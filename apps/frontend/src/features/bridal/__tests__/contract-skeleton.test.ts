import { describe, expect, it } from 'vitest';
import { buildContractSkeleton } from '../lib/contract-skeleton';
import type { ContractSettingsData } from '../api/contracts.api';

const settings = {
  balanceDueDaysBefore: 10,
  withdrawalNoticeDays: 30,
  studio: {
    name: 'Studio Jéssica Seixas Beauty',
    cnpj: '48.562.103/0001-71',
    address: 'Rua Álvares de Azevedo, 74 — Osasco',
    representative: 'Jéssica Seixas',
    representativeRg: '48.830.035-6',
    forumCity: 'Osasco',
    forumUf: 'SP',
  },
  texts: {
    title: 'CONTRATO PARTICULAR DE PRESTAÇÃO DE SERVIÇO',
    intro: 'Ao assinar, a CONTRATANTE declara ter lido.',
    parties: '**Contratado:** {{studio_nome}}, CNPJ {{studio_cnpj}}.',
    trialNote: 'Os testes da {{tipo_cliente}} em até {{prazo_restante_dias}} dias.',
    clauses: 'Foro de {{cidade_foro}}/{{uf_foro}}. Desistência: {{prazo_desistencia_dias}} dias.',
  },
} as unknown as ContractSettingsData;

describe('buildContractSkeleton', () => {
  it('troca as variáveis do studio e dos prazos', () => {
    const texto = buildContractSkeleton(settings);
    expect(texto).toContain('CNPJ 48.562.103/0001-71');
    expect(texto).toContain('Foro de Osasco/SP');
    expect(texto).toContain('em até 10 dias');
    expect(texto).toContain('Desistência: 30 dias');
    expect(texto).not.toContain('{{');
  });

  it('o tipo de cliente acompanha o evento escolhido', () => {
    expect(buildContractSkeleton(settings, 'noiva')).toContain('testes da NOIVA');
    expect(buildContractSkeleton(settings, 'debutante')).toContain('testes da DEBUTANTE');
  });

  it('deixa a ficha da contratante como lacuna, que é o que o formulário preenche', () => {
    const texto = buildContractSkeleton(settings) ?? '';
    for (const rotulo of ['Contratante:', 'CPF:', 'Celular 2:', 'Data do evento:']) {
      expect(texto).toContain(rotulo);
    }
  });

  it('sem configurações carregadas não inventa documento', () => {
    expect(buildContractSkeleton(null)).toBeNull();
    expect(buildContractSkeleton(undefined)).toBeNull();
  });
});
