import { describe, expect, it } from 'vitest';
import { MENU, filterMenuByAccess, flattenMenu } from '@/components/layout/menu-config';
import { MODULE_IDS } from '@/features/access/modules';

/**
 * Fase 14: o grupo Clínica só aparece com os itens do módulo ligados. Com os
 * módulos desligados, os itens não vêm no myAccess e o grupo some do menu.
 */
const CLINICA_LEAVES = ['prontuario', 'anamnese-fichas', 'anamnese-modelos'];
const OUTROS = ['agenda', 'clientes-todos', 'fin-comandas'];

function labelsOf(enabled: readonly string[]): string[] {
  return flattenMenu(filterMenuByAccess(MENU, new Set(enabled))).map(({ item }) => item.id);
}

describe('14 — menu da clínica por módulo', () => {
  it('os ids novos são módulos conhecidos no frontend', () => {
    expect(MODULE_IDS).toContain('prontuario');
    expect(MODULE_IDS).toContain('anamnese');
  });

  it('o grupo Clínica existe no menu com as três folhas', () => {
    const clinica = MENU.find((m) => m.id === 'clinica');
    expect(clinica).toBeTruthy();
    expect(clinica?.children?.map((c) => c.id)).toEqual(CLINICA_LEAVES);
  });

  it('com os itens da clínica ligados, as três telas aparecem', () => {
    const ids = labelsOf([...OUTROS, ...CLINICA_LEAVES]);
    for (const leaf of CLINICA_LEAVES) expect(ids).toContain(leaf);
  });

  it('sem os itens da clínica, nenhuma folha dela aparece', () => {
    const ids = labelsOf(OUTROS);
    for (const leaf of CLINICA_LEAVES) expect(ids).not.toContain(leaf);
  });

  it('só prontuário ligado: anamnese fica de fora', () => {
    const ids = labelsOf([...OUTROS, 'prontuario']);
    expect(ids).toContain('prontuario');
    expect(ids).not.toContain('anamnese-fichas');
    expect(ids).not.toContain('anamnese-modelos');
  });
});
