import { ALL_MODULES } from '../modules/module-catalog';
import { ROLE_PERMISSIONS } from '../permissions.catalog';
import { ACCESS_ITEMS } from './access-catalog';
import {
  checkAccess,
  expandGates,
  hasCostVisibility,
  isGranted,
  resolveAccess,
} from './access-resolve';

type Role = 'ADMIN' | 'MANAGER' | 'ATTENDANT' | 'PROFESSIONAL';
type Override = { itemId: string; enabled: boolean };

const ALL_IDS = [
  'agenda',
  'conceder-desconto',
  'clientes-todos',
  'profissionais-todos',
  'profissionais-perfis',
  'servicos-todos',
  'produtos-todos',
  'pacotes-todos',
  'categorias',
  'fin-controle',
  'fin-previsao',
  'fin-despesas-fixas',
  'fin-comissoes',
  'fin-credito',
  'fin-comandas',
  'excluir-comanda',
  'fin-regras-comissao',
  'noivas',
  'contratos',
  'criar-contrato',
  'comercial-painel',
  'comercial-leads',
  'comercial-pipeline',
  'comercial-lembretes',
  'comercial-relatorios',
  'comercial-config',
  'prontuario',
  'anamnese-fichas',
  'anamnese-modelos',
];

/** Matriz padrão aprovada (D-14, D-16): itens LIGADOS por papel, sem override. */
const EXPECTED_DEFAULTS: Record<Role, string[]> = {
  ADMIN: ALL_IDS,
  MANAGER: ALL_IDS,
  ATTENDANT: [
    'agenda',
    'clientes-todos',
    'profissionais-todos',
    'servicos-todos',
    'produtos-todos',
    'pacotes-todos',
    'categorias',
    'fin-credito',
    'fin-comandas',
    'noivas',
    'contratos',
    'comercial-painel',
    'comercial-leads',
    'comercial-pipeline',
    'comercial-lembretes',
  ],
  PROFESSIONAL: [
    'agenda',
    'clientes-todos',
    'profissionais-todos',
    'servicos-todos',
    'produtos-todos',
    'pacotes-todos',
    'categorias',
    'fin-comissoes',
    'fin-comandas',
    // Fase 14: registra a evolução e preenche a ficha, mas não edita modelos.
    'prontuario',
    'anamnese-fichas',
  ],
};

function access(role: Role, overrides: Override[] = []) {
  return resolveAccess({
    roleName: role,
    rolePermissions: ROLE_PERMISSIONS[role],
    overrides,
    enabledModules: ALL_MODULES,
  });
}

describe('10 — resolveAccess', () => {
  it('o catálogo tem os 29 ids da matriz', () => {
    expect(ACCESS_ITEMS.map((i) => i.id).sort()).toEqual([...ALL_IDS].sort());
  });

  const cases: Array<[Role, string, boolean]> = [];
  for (const role of Object.keys(EXPECTED_DEFAULTS) as Role[]) {
    for (const id of ALL_IDS) {
      cases.push([role, id, EXPECTED_DEFAULTS[role].includes(id)]);
    }
  }
  it.each(cases)('padrão %s / %s => ligado=%s', (role, id, enabled) => {
    const item = access(role).items.get(id)!;
    expect(item.enabled).toBe(enabled);
    expect(item.defaultEnabled).toBe(enabled);
    expect(item.source).toBe('DEFAULT');
  });

  it('contagens da matriz: 29, 29, 15 e 11', () => {
    expect(EXPECTED_DEFAULTS.ADMIN).toHaveLength(29);
    expect(EXPECTED_DEFAULTS.MANAGER).toHaveLength(29);
    expect(EXPECTED_DEFAULTS.ATTENDANT).toHaveLength(15);
    expect(EXPECTED_DEFAULTS.PROFESSIONAL).toHaveLength(11);
  });

  it('ATTENDANT sem override: fin-controle desligado, sem permissões', () => {
    const item = access('ATTENDANT').items.get('fin-controle')!;
    expect(item).toMatchObject({
      enabled: false,
      defaultEnabled: false,
      source: 'DEFAULT',
    });
    expect(item.permissions.size).toBe(0);
  });

  it('ATTENDANT + fin-controle ligado ganha financial.read e custo', () => {
    const a = access('ATTENDANT', [{ itemId: 'fin-controle', enabled: true }]);
    const item = a.items.get('fin-controle')!;
    expect(item.enabled).toBe(true);
    expect(item.source).toBe('GRANTED');
    expect(item.permissions.has('financial.read')).toBe(true);
    for (const p of ROLE_PERMISSIONS.ATTENDANT) {
      expect(item.permissions.has(p)).toBe(true);
    }
    expect(a.permissions.has('financial.read')).toBe(true);
    expect(isGranted(a, 'fin-controle')).toBe(true);
    expect(hasCostVisibility(a)).toBe(true);
    expect(hasCostVisibility(access('ATTENDANT'))).toBe(false);
  });

  it('MANAGER + fin-controle desligado: DENIED e ITEM_DISABLED', () => {
    const a = access('MANAGER', [{ itemId: 'fin-controle', enabled: false }]);
    const item = a.items.get('fin-controle')!;
    expect(item).toMatchObject({ enabled: false, source: 'DENIED' });
    expect(item.permissions.size).toBe(0);
    expect(checkAccess(a, ['fin-controle'], ['financial.read'])).toEqual({
      ok: false,
      reason: 'ITEM_DISABLED',
      missing: ['financial.read'],
    });
  });

  it('override igual ao padrão é no-op', () => {
    const a = access('MANAGER', [{ itemId: 'agenda', enabled: true }]);
    expect(a.items.get('agenda')!.source).toBe('DEFAULT');
  });

  it('override do ADMIN é ignorado (D-08)', () => {
    const a = access('ADMIN', [{ itemId: 'fin-controle', enabled: false }]);
    expect(a.items.get('fin-controle')).toMatchObject({
      enabled: true,
      source: 'DEFAULT',
    });
  });

  // Quick 261209-adm: D-09 passou a ser regra de quem CONCEDE (só o Admin);
  // o ajuste gravado vale para qualquer papel.
  it.each(['PROFESSIONAL', 'ATTENDANT'] as const)(
    '%s ganha profissionais-perfis quando o Admin concede',
    (role) => {
      const a = access(role, [
        { itemId: 'profissionais-perfis', enabled: true },
      ]);
      expect(a.items.get('profissionais-perfis')).toMatchObject({
        enabled: true,
        source: 'GRANTED',
      });
      expect(
        checkAccess(a, ['profissionais-perfis'], ['member.editRole']).ok,
      ).toBe(true);
      // Sem o ajuste, segue fora.
      expect(access(role).items.get('profissionais-perfis')!.enabled).toBe(
        false,
      );
    },
  );

  it('ganhar profissionais-perfis não abre updateMember pela equipe', () => {
    const a = access('ATTENDANT', [
      { itemId: 'profissionais-perfis', enabled: true },
    ]);
    // updateMember/resetMemberPassword usam o porteiro 'profissionais-todos',
    // que para a atendente segue com as permissões do papel.
    expect(
      checkAccess(a, ['profissionais-todos'], ['member.editRole']).ok,
    ).toBe(false);
  });

  it('override com id desconhecido é ignorado', () => {
    const a = access('ATTENDANT', [{ itemId: 'xyz', enabled: true }]);
    expect(a.items.has('xyz')).toBe(false);
    expect(a.items.size).toBe(29);
  });

  // Quick 261217-exc: 'excluir-comanda' nasce desligado para quem não é Admin/Gerente
  // (exige comanda.delete), então o ajuste por pessoa tem efeito de verdade.
  it.each(['ATTENDANT', 'PROFESSIONAL'] as const)(
    '261217-exc — %s só exclui comanda com o item concedido',
    (role) => {
      const sem = access(role);
      expect(sem.items.get('excluir-comanda')).toMatchObject({
        enabled: false,
        defaultEnabled: false,
        source: 'DEFAULT',
      });
      expect(sem.permissions.has('comanda.delete')).toBe(false);

      const com = access(role, [{ itemId: 'excluir-comanda', enabled: true }]);
      expect(com.items.get('excluir-comanda')).toMatchObject({
        enabled: true,
        source: 'GRANTED',
      });
      expect(com.items.get('excluir-comanda')!.permissions.has('comanda.delete')).toBe(true);
      expect(checkAccess(com, ['excluir-comanda'], ['comanda.delete'])).toEqual({ ok: true });
    },
  );

  // O item "Comandas" sozinho não dá excluir, nem ganho: é a armadilha do 261217-cct.
  it('261217-exc — ganhar fin-comandas não libera excluir', () => {
    const a = access('PROFESSIONAL', [{ itemId: 'fin-comandas', enabled: true }]);
    expect(a.permissions.has('comanda.delete')).toBe(false);
    expect(checkAccess(a, ['excluir-comanda'], ['comanda.delete'])).toMatchObject({
      ok: false,
      reason: 'ITEM_DISABLED',
    });
  });

  it('12.1 — ATTENDANT ganha conceder-desconto por ajuste (D-03)', () => {
    const a = access('ATTENDANT', [
      { itemId: 'conceder-desconto', enabled: true },
    ]);
    expect(a.items.get('conceder-desconto')).toMatchObject({
      enabled: true,
      source: 'GRANTED',
    });
    expect(checkAccess(a, ['conceder-desconto'], ['comanda.discount']).ok).toBe(
      true,
    );
    expect(
      checkAccess(
        access('ATTENDANT'),
        ['conceder-desconto'],
        ['comanda.discount'],
      ).ok,
    ).toBe(false);
  });

  it('261217-cct — ATTENDANT ganha criar-contrato por ajuste', () => {
    const a = access('ATTENDANT', [{ itemId: 'criar-contrato', enabled: true }]);
    expect(a.items.get('criar-contrato')).toMatchObject({
      enabled: true,
      source: 'GRANTED',
    });
    expect(checkAccess(a, ['criar-contrato'], ['contract.write']).ok).toBe(true);
    // Sem o ajuste segue como antes: lê e recebe pagamento, não cria.
    const base = access('ATTENDANT');
    expect(base.items.get('criar-contrato')!.enabled).toBe(false);
    expect(checkAccess(base, ['criar-contrato'], ['contract.write']).ok).toBe(
      false,
    );
    expect(checkAccess(base, ['NOIVAS_CONTRATOS'], ['contract.read']).ok).toBe(
      true,
    );
  });

  it('261217-cct — ganhar Contratos não dá mais criar/editar', () => {
    const a = access('PROFESSIONAL', [{ itemId: 'contratos', enabled: true }]);
    expect(a.items.get('contratos')!.permissions.has('contract.read')).toBe(
      true,
    );
    expect(a.permissions.has('contract.write')).toBe(false);
    expect(checkAccess(a, ['criar-contrato'], ['contract.write']).ok).toBe(
      false,
    );
  });

  it('261217-cct — MANAGER com criar-contrato desligado não cria', () => {
    const a = access('MANAGER', [{ itemId: 'criar-contrato', enabled: false }]);
    expect(a.permissions.has('contract.write')).toBe(true);
    expect(checkAccess(a, ['criar-contrato'], ['contract.write'])).toEqual({
      ok: false,
      reason: 'ITEM_DISABLED',
      missing: ['contract.write'],
    });
  });

  it('12.1 — MANAGER com conceder-desconto desligado não concede (Armadilha 1)', () => {
    const a = access('MANAGER', [
      { itemId: 'conceder-desconto', enabled: false },
    ]);
    expect(a.permissions.has('comanda.discount')).toBe(true);
    expect(checkAccess(a, ['conceder-desconto'], ['comanda.discount']).ok).toBe(
      false,
    );
  });

  it('Pitfall 4: comercial-relatorios não dá manage em leads/pipeline', () => {
    const a = access('ATTENDANT', [
      { itemId: 'comercial-relatorios', enabled: true },
    ]);
    expect(
      checkAccess(a, ['comercial-relatorios'], ['commercial.manage']),
    ).toEqual({ ok: true });
    expect(
      checkAccess(a, ['COMERCIAL_NEGOCIOS'], ['commercial.manage']),
    ).toEqual({
      ok: false,
      reason: 'MISSING_PERMISSIONS',
      missing: ['commercial.manage'],
    });
  });

  it('PROFESSIONAL + comercial-leads passa em COMERCIAL_NEGOCIOS (D-05)', () => {
    const a = access('PROFESSIONAL', [
      { itemId: 'comercial-leads', enabled: true },
    ]);
    expect(
      checkAccess(a, ['COMERCIAL_NEGOCIOS'], ['commercial.manage']),
    ).toEqual({
      ok: true,
    });
  });

  it('Pitfall 5: PROFESSIONAL + noivas escreve noivas, agenda segue o papel', () => {
    const a = access('PROFESSIONAL', [{ itemId: 'noivas', enabled: true }]);
    expect(
      checkAccess(
        a,
        ['NOIVAS_CONTRATOS'],
        ['bridal.write', 'appointment.write'],
      ),
    ).toEqual({ ok: true });
    expect(checkAccess(a, ['agenda'], ['appointment.write'])).toEqual({
      ok: false,
      reason: 'MISSING_PERMISSIONS',
      missing: ['appointment.write'],
    });
  });

  it('porteiro CLIENTES_REF é OU entre os consumidores', () => {
    const off = (id: string): Override => ({ itemId: id, enabled: false });
    const a = access('PROFESSIONAL', [off('agenda')]);
    expect(checkAccess(a, ['CLIENTES_REF'], ['client.read'])).toEqual({
      ok: true,
    });
    const b = access('PROFESSIONAL', [
      off('agenda'),
      off('clientes-todos'),
      off('fin-comandas'),
      off('prontuario'),
      off('anamnese-fichas'),
    ]);
    expect(checkAccess(b, ['CLIENTES_REF'], ['client.read'])).toMatchObject({
      ok: false,
      reason: 'ITEM_DISABLED',
    });
  });

  it('sem porteiro usa só as permissões do papel', () => {
    const a = access('ATTENDANT');
    expect(checkAccess(a, [], ['notification.read'])).toEqual({ ok: true });
    expect(checkAccess(a, [], ['financial.read'])).toEqual({
      ok: false,
      reason: 'MISSING_PERMISSIONS',
      missing: ['financial.read'],
    });
  });

  it('expandGates une sem repetição e descarta nomes desconhecidos', () => {
    const out = expandGates(['CLIENTES_REF', 'agenda', 'NAO_EXISTE']);
    expect(new Set(out).size).toBe(out.length);
    expect(out).toContain('clientes-todos');
    expect(out).toContain('agenda');
    expect(out).not.toContain('NAO_EXISTE');
  });
});

describe('13 — módulos', () => {
  const without = (...off: string[]) =>
    new Set([...ALL_MODULES].filter((m) => !off.includes(m)));
  const acc = (
    role: Role,
    mods: ReadonlySet<(typeof ALL_MODULES extends Set<infer T> ? T : never)>,
    overrides: Override[] = [],
  ) =>
    resolveAccess({
      roleName: role,
      rolePermissions: ROLE_PERMISSIONS[role],
      overrides,
      enabledModules: mods,
    });

  it('ADMIN com comercial desligado perde itens e permissões', () => {
    const a = acc('ADMIN', without('comercial') as never);
    for (const id of ALL_IDS.filter((i) => i.startsWith('comercial-'))) {
      expect(a.items.get(id)).toMatchObject({
        enabled: false,
        moduleDisabled: true,
        defaultEnabled: false,
      });
      expect(a.items.get(id)!.permissions.size).toBe(0);
    }
    expect(a.rolePermissions.has('commercial.read')).toBe(false);
    expect(a.permissions.has('commercial.read')).toBe(false);
  });

  it('MANAGER sem produtos: product.read recusado, service.read ok', () => {
    const a = acc('MANAGER', without('produtos') as never);
    const r = checkAccess(a, ['CATALOGO_REF'], ['product.read']);
    expect(r.ok).toBe(false);
    expect(checkAccess(a, ['CATALOGO_REF'], ['service.read']).ok).toBe(true);
  });

  it('ATTENDANT com noivas ganho e contratos desligado', () => {
    const a = acc('ATTENDANT', without('contratos') as never, [
      { itemId: 'noivas', enabled: true },
    ]);
    expect(a.permissions.has('contract.read')).toBe(false);
    expect(a.items.get('noivas')!.permissions.has('contract.read')).toBe(false);
    expect(a.permissions.has('bridal.read')).toBe(true);
  });

  it('MODULE_DISABLED sem gates e com gates; ITEM_DISABLED por override', () => {
    const a = acc('MANAGER', without('comissoes', 'comanda') as never);
    expect(checkAccess(a, [], ['commission.read'])).toMatchObject({
      ok: false,
      reason: 'MODULE_DISABLED',
    });
    expect(checkAccess(a, ['fin-comandas'], ['comanda.read'])).toMatchObject({
      reason: 'MODULE_DISABLED',
    });
    const b = acc('ATTENDANT', ALL_MODULES as never, [
      { itemId: 'fin-comandas', enabled: false },
    ]);
    expect(checkAccess(b, ['fin-comandas'], ['comanda.read'])).toMatchObject({
      reason: 'ITEM_DISABLED',
    });
  });

  it('custo continua visível para ADMIN e enabledModules é repassado', () => {
    const mods = without('financeiro', 'pacotes');
    const a = acc('ADMIN', mods as never);
    expect(hasCostVisibility(a)).toBe(true);
    expect(a.enabledModules).toBe(mods);
  });
});
