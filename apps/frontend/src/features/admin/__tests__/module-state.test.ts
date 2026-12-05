import { describe, expect, it } from 'vitest';
import {
  cascadeMessage,
  closeModules,
  dependentDisabledReason,
  isException,
  toggleModule,
} from '../lib/module-state';
import { MODULES } from './admin-fixtures';

describe('module-state (fase 13)', () => {
  it('closeModules tira dependentes sem o base', () => {
    expect(closeModules(['contratos', 'comissoes'], MODULES)).toEqual([]);
    expect(closeModules(['contratos', 'eventos'], MODULES)).toEqual(['eventos', 'contratos']);
  });

  it('desligar o base desliga o dependente (cascata)', () => {
    const current = ['comanda', 'comissoes', 'eventos', 'contratos'];
    const r = toggleModule(current, 'comanda', false, MODULES);
    expect(r).toEqual({ next: ['eventos', 'contratos'], cascaded: ['comissoes'] });
  });

  it('ligar dependente com o base desligado é recusado', () => {
    expect(toggleModule([], 'contratos', true, MODULES)).toEqual({
      blocked: 'Ligue Eventos e noivas antes de ligar Contratos.',
    });
  });

  it('ligar com o base ligado entra na ordem do catálogo', () => {
    expect(toggleModule(['eventos'], 'contratos', true, MODULES)).toEqual({
      next: ['eventos', 'contratos'],
      cascaded: [],
    });
  });

  it('isException compara empresa e grupo', () => {
    expect(isException(['comanda'], ['comanda', 'comercial'], 'comercial')).toBe(true);
    expect(isException(['comanda'], ['comanda', 'comercial'], 'comanda')).toBe(false);
    expect(isException(['comanda'], [], 'comanda')).toBe(true);
  });

  it('dependentDisabledReason diz qual base ligar', () => {
    expect(dependentDisabledReason('contratos', ['comanda'], MODULES)).toBe(
      'Ligue Eventos e noivas antes.',
    );
    expect(dependentDisabledReason('contratos', ['eventos'], MODULES)).toBeNull();
    expect(dependentDisabledReason('comanda', [], MODULES)).toBeNull();
  });

  it('cascadeMessage monta a frase', () => {
    expect(cascadeMessage(['comissoes'], 'comanda', MODULES)).toBe(
      'Comissões também foi desligado porque depende de Comanda e caixa.',
    );
    expect(cascadeMessage([], 'comanda', MODULES)).toBeNull();
  });
});
