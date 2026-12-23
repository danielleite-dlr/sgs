import { describe, it, expect } from 'vitest';
import { derivedBadges } from '../lib/contract-labels';

/**
 * O selo de aceite saía de `needsAcceptance` puro, que é só
 * `acceptedVersion !== currentVersion` — verdade em TODO contrato nunca aceito. Resultado
 * na lista: dezenas de rascunhos marcados "Aguardando aceite" sem terem sido enviados
 * para ninguém, e contrato em "Aguardando aceite" com o texto repetido duas vezes.
 */
const base = {
  status: 'draft',
  depositPending: '0.00',
  balanceDueSoon: false,
  balanceOverdue: false,
  settled: false,
  needsAcceptance: true,
  acceptedVersion: null as number | null,
  daysToBalanceDue: 30,
};

const rotulos = (c: Partial<typeof base>) =>
  derivedBadges({ ...base, ...c }).map((b) => b.label);

describe('selo de aceite na lista e no contrato', () => {
  it('rascunho nunca aceito não está esperando ninguém', () => {
    expect(rotulos({ status: 'draft' })).not.toContain('Aguardando aceite');
    expect(rotulos({ status: 'draft' })).not.toContain('Reaceite pendente');
  });

  it('aguardando aceite não repete o próprio status como selo', () => {
    expect(rotulos({ status: 'awaiting_acceptance' })).toEqual([]);
  });

  it('aceito e editado depois pede reaceite, com esse nome', () => {
    expect(rotulos({ status: 'active', acceptedVersion: 1 })).toContain('Reaceite pendente');
  });

  it('aceito na versão atual não pede nada', () => {
    expect(rotulos({ status: 'active', acceptedVersion: 2, needsAcceptance: false })).toEqual(
      [],
    );
  });

  it('os outros selos seguem iguais', () => {
    expect(rotulos({ depositPending: '300.00' })).toContain('Entrada pendente');
    expect(rotulos({ settled: true })).toContain('Quitado');
    expect(rotulos({ balanceOverdue: true })).toContain('Vencido');
    expect(rotulos({ balanceDueSoon: true, daysToBalanceDue: 1 })).toContain('Vence em 1 dia');
    // contrato cancelado não ganha selo nenhum
    expect(rotulos({ status: 'cancelled', settled: true })).toEqual([]);
  });
});
