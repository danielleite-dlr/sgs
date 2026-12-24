import { DEFAULT_CONTRACT_TEXTS } from './contract-texts';
import { buildModelSnapshot, MODEL_CODE, type ModelSnapshotInput } from './contract-model-snapshot';
import { snapshotToPlainText } from './contract-snapshot';

function input(overrides: Partial<ModelSnapshotInput> = {}): ModelSnapshotInput {
  return {
    kind: 'noiva',
    generatedOn: '2026-12-24',
    studio: {
      name: 'Studio JS',
      cnpj: '12.345.678/0001-90',
      address: 'Rua das Flores, 100, Centro, Osasco/SP',
      representative: 'Josi Silva',
      representativeRg: '12.345.678-9',
      forumCity: 'Osasco',
      forumUf: 'SP',
    },
    texts: DEFAULT_CONTRACT_TEXTS,
    letterhead: { sha256: 'a'.repeat(64), mimeType: 'image/png' },
    balanceDueDaysBefore: 10,
    withdrawalNoticeDays: 30,
    ...overrides,
  };
}

describe('buildModelSnapshot', () => {
  it('troca as variáveis do studio e mantém o timbrado', () => {
    const s = buildModelSnapshot(input());
    expect(s.code).toBe(MODEL_CODE);
    expect(s.texts.parties).toContain('Studio JS');
    expect(s.texts.parties).toContain('12.345.678/0001-90');
    expect(s.texts.parties).not.toContain('{{');
    expect(s.texts.clauses).toContain('Cidade de Osasco, Estado de São Paulo');
    expect(s.texts.trialNote).toContain('NOIVA');
    expect(s.letterhead).toEqual({ sha256: 'a'.repeat(64), mimeType: 'image/png' });
  });

  it('deixa a ficha da contratante e a data do evento em branco', () => {
    const s = buildModelSnapshot(input());
    expect(s.contractor).toEqual({
      name: '',
      cpf: '',
      rg: '',
      address: '',
      postalCode: '',
      email: '',
      phone1: '',
      phone2: '',
      phone3: '',
    });
    expect(s.event.date).toBe('');
    expect(s.event.time).toBe('');
    // Local e endereço do atendimento já saem com o studio, como no contrato de verdade.
    expect(s.event.locationName).toBe('Studio JS');
    expect(s.event.serviceAddress).toBe('Rua das Flores, 100, Centro, Osasco/SP');
  });

  it('orçamento zerado e uma linha de sinal em branco', () => {
    const s = buildModelSnapshot(input());
    expect(s.budget.package).toEqual({ name: '', description: null, cents: 0 });
    expect(s.budget.extras).toEqual([]);
    expect(s.budget.discount).toBeNull();
    expect(s.budget.totalCents).toBe(0);
    expect(s.payment.mode).toBe('sinal');
    expect(s.payment.installments).toEqual([{ seq: 1, dueDate: '', cents: 0 }]);
    expect(s.payment.balanceDueDaysBefore).toBe(10);
  });

  it('debutante troca o tipo de cliente nos textos', () => {
    const s = buildModelSnapshot(input({ kind: 'debutante' }));
    expect(s.kind).toBe('debutante');
    expect(s.texts.trialNote).toContain('DEBUTANTE');
    expect(s.debutanteName).toBe('');
  });

  it('o texto puro sai sem data quebrada', () => {
    const txt = snapshotToPlainText(buildModelSnapshot(input()));
    expect(txt).not.toContain('undefined');
    expect(txt).toContain('Data do evento:');
  });
});
