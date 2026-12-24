import { resolvePersonClientTx, type BridalPersonRef } from './bridal-clients';
import { BridalError } from './bridal-errors';
import type { TenantPrismaClient } from '../database/types';

/**
 * Cadastro rápido da cliente dentro do formulário do contrato (261224-fic). A ficha
 * inteira vem daqui porque é o que o contrato imprime, e CPF, endereço e Celular 2
 * travam a geração do link de assinatura (D-09).
 */
describe('resolvePersonClientTx — ficha da cliente nova', () => {
  function fakeTx() {
    const create = jest.fn().mockResolvedValue({ id: 'c-novo' });
    const tx = { client: { create, findFirst: jest.fn() } } as unknown as TenantPrismaClient;
    return { tx, create };
  }

  const novo = (newClient: NonNullable<BridalPersonRef['newClient']>): BridalPersonRef => ({
    newClient,
  });

  it('grava a ficha inteira, com o CPF só em dígitos', async () => {
    const { tx, create } = fakeTx();
    const id = await resolvePersonClientTx(
      tx,
      'org-1',
      novo({
        fullName: '  Ana Souza  ',
        phone: '(11) 98888-7777',
        phone2: '(11) 97777-6666',
        phone3: '(11) 96666-5555',
        cpf: '529.982.247-25',
        rg: '12.345.678-9',
        email: 'ana@example.com',
        address: 'Rua das Flores, 10 — Osasco',
        postalCode: '06083-290',
      }),
    );
    expect(id).toBe('c-novo');
    expect(create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        fullName: 'Ana Souza',
        phone: '(11) 98888-7777',
        phone2: '(11) 97777-6666',
        phone3: '(11) 96666-5555',
        cpf: '52998224725',
        rg: '12.345.678-9',
        email: 'ana@example.com',
        address: 'Rua das Flores, 10 — Osasco',
        postalCode: '06083-290',
      },
      select: { id: true },
    });
  });

  it('campo em branco vira null, e não string vazia', async () => {
    const { tx, create } = fakeTx();
    await resolvePersonClientTx(tx, 'org-1', novo({ fullName: 'Bia', cpf: '   ', address: '' }));
    expect(create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        fullName: 'Bia',
        phone: null,
        phone2: null,
        phone3: null,
        cpf: null,
        rg: null,
        email: null,
        address: null,
        postalCode: null,
      },
      select: { id: true },
    });
  });

  it('CPF inválido é recusado antes de gravar', async () => {
    const { tx, create } = fakeTx();
    await expect(
      resolvePersonClientTx(tx, 'org-1', novo({ fullName: 'Bia', cpf: '111.111.111-11' })),
    ).rejects.toThrow(BridalError);
    expect(create).not.toHaveBeenCalled();
  });

  it('valor acima do limite da coluna é recusado, apontando o campo', async () => {
    const { tx, create } = fakeTx();
    await expect(
      resolvePersonClientTx(tx, 'org-1', novo({ fullName: 'Bia', phone2: '9'.repeat(31) })),
    ).rejects.toMatchObject({ field: 'newClient.phone2' });
    expect(create).not.toHaveBeenCalled();
  });
});
