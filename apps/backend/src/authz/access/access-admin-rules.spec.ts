import { ALL_MODULES } from '../modules/module-catalog';
import { ACCESS_ITEMS } from './access-catalog';
import { itemAdjustability, targetLock } from './access-admin-rules';
import { resolveAccess } from './access-resolve';

const item = (id: string) => ACCESS_ITEMS.find((i) => i.id === id)!;

describe('targetLock', () => {
  const base = { actorId: 'a', targetId: 'b', actorCanManageAccess: true };

  it('Admin no Admin', () => {
    expect(
      targetLock({ ...base, actorRole: 'ADMIN', targetRole: 'ADMIN' }),
    ).toEqual({
      code: 'ACCESS_TARGET_ADMIN',
      message: 'O Administrador sempre tem todos os acessos.',
    });
  });

  it.each(['ADMIN', 'MANAGER'])('%s no Assistente', (actorRole) => {
    expect(
      targetLock({ ...base, actorRole, targetRole: 'ASSISTANT' }),
    ).toMatchObject({ code: 'ACCESS_TARGET_ASSISTANT' });
  });

  it.each(['MANAGER', 'ATTENDANT', 'PROFESSIONAL'])('Admin em %s', (r) => {
    expect(
      targetLock({ ...base, actorRole: 'ADMIN', targetRole: r }),
    ).toBeNull();
  });

  it.each(['ATTENDANT', 'PROFESSIONAL'])('Gerente em %s', (r) => {
    expect(
      targetLock({ ...base, actorRole: 'MANAGER', targetRole: r }),
    ).toBeNull();
  });

  it('Gerente em Gerente, em si mesmo e no Admin', () => {
    expect(
      targetLock({ ...base, actorRole: 'MANAGER', targetRole: 'MANAGER' }),
    ).toEqual({
      code: 'ACCESS_TARGET_FORBIDDEN',
      message: 'Só o Administrador ajusta Gerentes.',
    });
    expect(
      targetLock({
        actorRole: 'MANAGER',
        actorId: 'a',
        actorCanManageAccess: true,
        targetRole: 'MANAGER',
        targetId: 'a',
      }),
    ).toEqual({
      code: 'ACCESS_TARGET_SELF',
      message: 'Ninguém ajusta os próprios acessos.',
    });
    expect(
      targetLock({ ...base, actorRole: 'MANAGER', targetRole: 'ADMIN' })?.code,
    ).toBe('ACCESS_TARGET_ADMIN');
  });

  it.each(['ATTENDANT', 'PROFESSIONAL'])(
    '%s sem o item Perfis de acesso não ajusta ninguém',
    (r) => {
      expect(
        targetLock({
          ...base,
          actorCanManageAccess: false,
          actorRole: r,
          targetRole: 'ATTENDANT',
        })?.code,
      ).toBe('ACCESS_TARGET_FORBIDDEN');
    },
  );

  // Quick 261209-adm: o Admin pode conceder Perfis de acesso; quem recebe
  // ajusta como o Gerente (D-05).
  it.each(['ATTENDANT', 'PROFESSIONAL'])(
    '%s com Perfis de acesso ajusta como o Gerente',
    (r) => {
      expect(
        targetLock({ ...base, actorRole: r, targetRole: 'ATTENDANT' }),
      ).toBeNull();
      expect(
        targetLock({ ...base, actorRole: r, targetRole: 'PROFESSIONAL' }),
      ).toBeNull();
      expect(
        targetLock({ ...base, actorRole: r, targetRole: 'MANAGER' })?.code,
      ).toBe('ACCESS_TARGET_FORBIDDEN');
      expect(
        targetLock({ ...base, actorRole: r, targetRole: 'ADMIN' })?.code,
      ).toBe('ACCESS_TARGET_ADMIN');
      expect(
        targetLock({
          ...base,
          actorRole: r,
          targetId: base.actorId,
          targetRole: r,
        })?.code,
      ).toBe('ACCESS_TARGET_SELF');
    },
  );

  it('Gerente sem o item Perfis de acesso não ajusta ninguém', () => {
    expect(
      targetLock({
        ...base,
        actorCanManageAccess: false,
        actorRole: 'MANAGER',
        targetRole: 'ATTENDANT',
      }),
    ).toEqual({
      code: 'ACCESS_TARGET_FORBIDDEN',
      message: 'Você não tem o acesso Perfis de acesso.',
    });
  });
});

describe('itemAdjustability', () => {
  const admin = resolveAccess({
    roleName: 'ADMIN',
    rolePermissions: [],
    overrides: [],
    enabledModules: ALL_MODULES,
  });
  const manager = (overrides: { itemId: string; enabled: boolean }[]) =>
    resolveAccess({
      roleName: 'MANAGER',
      rolePermissions: ACCESS_ITEMS.flatMap((i) => [...i.requires]),
      overrides,
      enabledModules: ALL_MODULES,
    });

  // Quick 261209-adm: nenhum item fica fora do alcance do Admin (D-08).
  it('Admin liga Perfis de acesso para Atendente e Profissional', () => {
    for (const role of ['ATTENDANT', 'PROFESSIONAL']) {
      expect(
        itemAdjustability(admin, role, item('profissionais-perfis'), false),
      ).toEqual({ adjustable: true, lockReason: null });
    }
  });

  it('Gerente não liga Perfis de acesso para Atendente (D-09)', () => {
    expect(
      itemAdjustability(
        manager([]),
        'ATTENDANT',
        item('profissionais-perfis'),
        false,
      ),
    ).toEqual({
      adjustable: false,
      lockReason: 'Só o Administrador concede Perfis de acesso.',
    });
  });

  it('Gerente desliga Perfis de acesso de quem já tem', () => {
    expect(
      itemAdjustability(
        manager([]),
        'ATTENDANT',
        item('profissionais-perfis'),
        true,
      ),
    ).toEqual({ adjustable: true, lockReason: null });
  });

  it('Gerente sem o item não concede, mas desliga', () => {
    const m = manager([{ itemId: 'fin-controle', enabled: false }]);
    expect(
      itemAdjustability(m, 'ATTENDANT', item('fin-controle'), false),
    ).toEqual({
      adjustable: false,
      lockReason: 'Você não tem este acesso, então não pode concedê-lo.',
    });
    expect(
      itemAdjustability(m, 'ATTENDANT', item('fin-controle'), true).adjustable,
    ).toBe(true);
  });

  it('Admin ajusta fin-controle', () => {
    expect(
      itemAdjustability(admin, 'ATTENDANT', item('fin-controle'), false),
    ).toEqual({ adjustable: true, lockReason: null });
  });
});
