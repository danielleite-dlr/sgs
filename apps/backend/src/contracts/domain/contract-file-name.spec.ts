import { contractFileName } from './contract-file-name';

describe('contractFileName', () => {
  it('noiva', () => {
    expect(contractFileName('CT-2027-048', 'noiva', 'Luciana Aguiar', '2027-01-09')).toBe(
      'CT-2027-048 - Noiva Luciana Aguiar - 09-01-2027.pdf',
    );
  });
  it('debutante', () => {
    expect(contractFileName('CT-2027-001', 'debutante', 'Ana Luíza', '2027-03-05')).toBe(
      'CT-2027-001 - Debutante Ana Luiza - 05-03-2027.pdf',
    );
  });
  it('tira acento e o que não serve para nome de arquivo', () => {
    expect(contractFileName('CT-2026-010', 'noiva', "  Maria  -- D'Ávila!! ", '2026-12-20')).toBe(
      'CT-2026-010 - Noiva Maria - D Avila - 20-12-2026.pdf',
    );
  });
  it('prévia e campos vazios têm saída previsível', () => {
    expect(contractFileName('PRÉVIA', 'noiva', '   ', '2026-12-20')).toBe(
      'PREVIA - Noiva sem nome - 20-12-2026.pdf',
    );
    expect(contractFileName('', 'noiva', 'Ana', '')).toBe('Contrato - Noiva Ana - sem data.pdf');
  });
});
