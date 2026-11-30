import type { AccessItemData, MyAccessData } from '@/features/access/access.api';

const ROLE_PERMISSIONS = [
  'comanda.read',
  'comanda.write',
  'comanda.discount',
  'appointment.write',
  'client.write',
];

function item(id: string, enabled = true): AccessItemData {
  return {
    id,
    label: id,
    group: 'agenda',
    groupLabel: 'Agenda',
    enabled,
    defaultEnabled: true,
    source: 'DEFAULT',
    adjustable: true,
    lockReason: null,
    permissions: [...ROLE_PERMISSIONS],
  };
}

/** myAccess de teste com o item "Conceder desconto" (fase 12.1); `extra` = outros itens ligados. */
export function discountAccess(
  enabled: boolean,
  extra: readonly string[] = ['agenda', 'fin-comandas'],
): MyAccessData {
  return {
    memberId: 'm-gerente',
    roleName: 'MANAGER',
    permissions: [...ROLE_PERMISSIONS],
    canManageAccess: false,
    items: [
      ...extra.map((id) => item(id)),
      {
        id: 'conceder-desconto',
        label: 'Conceder desconto',
        group: 'agenda',
        groupLabel: 'Agenda',
        enabled,
        defaultEnabled: true,
        source: enabled ? 'DEFAULT' : 'DENIED',
        adjustable: true,
        lockReason: null,
        permissions: enabled ? ['comanda.discount'] : [],
      },
    ],
  };
}
