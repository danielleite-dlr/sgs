import { hiddenDataMessage, metricsFor } from './admin-module-text';

describe('admin-module-text', () => {
  it('monta a frase do D-18', () => {
    expect(
      hiddenDataMessage('Studio JS', { contracts: 14, bridal_groups: 3 }),
    ).toBe(
      'A Studio JS tem 14 contratos e 3 grupos de noivas. Ficam ocultos, nada é apagado. Ao religar, volta tudo.',
    );
  });

  it('usa singular e lista com vírgulas', () => {
    expect(hiddenDataMessage('X', { contracts: 1 })).toBe(
      'A X tem 1 contrato. Ficam ocultos, nada é apagado. Ao religar, volta tudo.',
    );
    expect(
      hiddenDataMessage('X', { contracts: 2, bridal_groups: 1, products: 5 }),
    ).toContain('2 contratos, 1 grupo de noivas e 5 produtos.');
  });

  it('ignora zeros e devolve null sem nada', () => {
    expect(hiddenDataMessage('X', { contracts: 0 })).toBeNull();
    expect(hiddenDataMessage('X', {})).toBeNull();
  });

  it('metricsFor mapeia módulos para métricas', () => {
    expect(metricsFor(['contratos', 'eventos'])).toEqual([
      'contracts',
      'bridal_groups',
    ]);
  });
});
