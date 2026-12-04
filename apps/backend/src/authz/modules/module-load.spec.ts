import type { TenantPrismaClient } from '../../database/types';
import { assertModuleEnabledTx, loadEnabledModulesTx } from './module-load';

const tx = (rows: unknown[] | Error): TenantPrismaClient =>
  ({
    $queryRaw:
      rows instanceof Error
        ? jest.fn().mockRejectedValue(rows)
        : jest.fn().mockResolvedValue(rows),
  }) as unknown as TenantPrismaClient;

const g = (m: string) => ({ module_id: m, source: 'group', enabled: true });

describe('module-load', () => {
  it('grupo menos exceção desligada', async () => {
    const r = await loadEnabledModulesTx(
      tx([
        g('comanda'),
        g('comercial'),
        { module_id: 'comercial', source: 'override', enabled: false },
      ]),
    );
    expect([...r]).toEqual(['comanda']);
  });

  it('exceção ligada de módulo fora do grupo entra', async () => {
    const r = await loadEnabledModulesTx(
      tx([
        g('comanda'),
        { module_id: 'produtos', source: 'override', enabled: true },
      ]),
    );
    expect(r.has('produtos')).toBe(true);
    expect(r.has('comanda')).toBe(true);
  });

  it('erro propaga (fail-closed)', async () => {
    await expect(loadEnabledModulesTx(tx(new Error('db')))).rejects.toThrow(
      'db',
    );
  });

  it('assertModuleEnabledTx', async () => {
    const t = tx([g('comanda')]);
    await expect(
      assertModuleEnabledTx(t, 'contratos', () => new Error('x')),
    ).rejects.toThrow('x');
    await expect(
      assertModuleEnabledTx(t, 'comanda', () => new Error('x')),
    ).resolves.toBeDefined();
  });
});
