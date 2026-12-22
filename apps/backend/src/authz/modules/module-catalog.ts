import { PERMISSIONS as P, type Permission } from "../permissions.catalog";

/**
 * Fase 13 — catálogo de módulos (puro, sem I/O).
 *
 * Módulo = conjunto de itens do catálogo de acesso (fase 10) que a empresa
 * pode ter ligado ou desligado (D-02). Os ids são estáveis e gravados em
 * `company_group_modules.module_id` e `organization_module_overrides.module_id`:
 * nunca renomear. O Núcleo (D-05) está sempre ligado. Placeholders de
 * Relatórios/Marketing/Configurações ficam fora dos módulos até virarem telas
 * reais.
 */
export const MODULE_IDS = [
  "comanda",
  "financeiro",
  "comissoes",
  "produtos",
  "pacotes",
  "eventos",
  "contratos",
  "comercial",
  "prontuario",
  "anamnese",
] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export interface ModuleDef {
  id: ModuleId;
  /** Nome mostrado no /admin (PT-BR). */
  label: string;
  /** Itens de ACCESS_ITEMS (inclui itens de ação como 'conceder-desconto'). */
  items: readonly string[];
  /** Folhas placeholder do menu que pertencem ao módulo (D-06). */
  placeholderMenuIds: readonly string[];
  /** Folhas derivadas do menu (sem item próprio). */
  derivedMenuIds: readonly string[];
  /** Permissões retiradas do conjunto efetivo quando o módulo está desligado. */
  permissions: readonly Permission[];
  /** D-07: só liga com estes ligados; desligar um deles desliga este. */
  requires: readonly ModuleId[];
}

export const MODULES: readonly ModuleDef[] = [
  {
    id: "comanda",
    label: "Comanda e caixa",
    items: ["fin-comandas", "conceder-desconto", "excluir-comanda"],
    placeholderMenuIds: ["fin-caixa", "fin-motivos"],
    derivedMenuIds: [],
    permissions: [
      P.COMANDA_READ,
      P.COMANDA_WRITE,
      P.COMANDA_CLOSE,
      P.COMANDA_REOPEN,
      P.COMANDA_DELETE,
      P.COMANDA_DISCOUNT,
    ],
    requires: [],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    items: [
      "fin-controle",
      "fin-previsao",
      "fin-despesas-fixas",
      "fin-credito",
    ],
    placeholderMenuIds: [
      "fin-fluxo",
      "fin-despesas",
      "fin-clientes-debito",
      "fin-contas",
      "fin-exportacao",
      "fin-antecipacao",
    ],
    derivedMenuIds: [],
    permissions: [
      P.FINANCIAL_READ,
      P.FINANCIAL_EXPENSE_WRITE,
      P.CREDIT_READ,
      P.CREDIT_ADJUST,
    ],
    requires: [],
  },
  {
    id: "comissoes",
    label: "Comissões",
    items: ["fin-comissoes", "fin-regras-comissao"],
    placeholderMenuIds: ["fin-pagamento-prof"],
    derivedMenuIds: [],
    permissions: [
      P.COMMISSION_READ,
      P.COMMISSION_WRITE,
      P.COMMISSION_RECORD_READ,
      P.COMMISSION_PAYMENT_WRITE,
    ],
    requires: ["comanda"],
  },
  {
    id: "produtos",
    label: "Produtos e estoque",
    items: ["produtos-todos"],
    placeholderMenuIds: ["produtos-ranking"],
    derivedMenuIds: [],
    permissions: [P.PRODUCT_READ, P.PRODUCT_WRITE, P.PRODUCT_ADJUST_STOCK],
    requires: [],
  },
  {
    id: "pacotes",
    label: "Pacotes",
    items: ["pacotes-todos"],
    placeholderMenuIds: [],
    derivedMenuIds: [],
    permissions: [P.PACKAGE_READ, P.PACKAGE_WRITE],
    requires: [],
  },
  {
    id: "eventos",
    label: "Eventos e noivas",
    items: ["noivas"],
    placeholderMenuIds: [],
    derivedMenuIds: [],
    permissions: [
      P.BRIDAL_READ,
      P.BRIDAL_WRITE,
      P.BRIDAL_AI_SUGGEST,
      P.BRIDAL_SCHEDULE_OVERRIDE,
    ],
    requires: [],
  },
  {
    id: "contratos",
    label: "Contratos",
    items: ["contratos", "criar-contrato"],
    placeholderMenuIds: [],
    derivedMenuIds: [],
    permissions: [
      P.CONTRACT_READ,
      P.CONTRACT_WRITE,
      P.CONTRACT_PAYMENT,
      P.CONTRACT_CANCEL,
      P.CONTRACT_SETTINGS,
    ],
    requires: ["eventos"],
  },
  {
    id: "comercial",
    label: "Comercial",
    items: [
      "comercial-painel",
      "comercial-leads",
      "comercial-pipeline",
      "comercial-lembretes",
      "comercial-relatorios",
      "comercial-config",
    ],
    placeholderMenuIds: [],
    derivedMenuIds: ["comercial-whatsapp"],
    permissions: [P.COMMERCIAL_READ, P.COMMERCIAL_WRITE, P.COMMERCIAL_MANAGE],
    requires: [],
  },
  // Fase 14: módulos da clínica de estética. Ligados por padrão só no grupo
  // "Clínica de estética"; desligar esconde as telas e corta a API, sem apagar
  // dado nenhum (D-03).
  {
    id: "prontuario",
    label: "Prontuário",
    items: ["prontuario"],
    placeholderMenuIds: [],
    derivedMenuIds: [],
    permissions: [P.CLINICAL_READ, P.CLINICAL_WRITE],
    requires: [],
  },
  {
    id: "anamnese",
    label: "Anamnese",
    items: ["anamnese-fichas", "anamnese-modelos"],
    placeholderMenuIds: [],
    derivedMenuIds: [],
    permissions: [P.ANAMNESIS_READ, P.ANAMNESIS_WRITE, P.ANAMNESIS_MANAGE],
    // A ficha vive no prontuário da cliente: sem prontuário não há onde mostrá-la.
    requires: ["prontuario"],
  },
];

export const MODULE_BY_ID: ReadonlyMap<ModuleId, ModuleDef> = new Map(
  MODULES.map((m) => [m.id, m]),
);

/** Empresa com tudo ligado (referência e testes). */
export const ALL_MODULES: ReadonlySet<ModuleId> = new Set(MODULE_IDS);

/** D-05: itens do Núcleo, sempre ligados. */
export const CORE_ITEM_IDS: readonly string[] = [
  "agenda",
  "clientes-todos",
  "profissionais-todos",
  "profissionais-perfis",
  "servicos-todos",
  "categorias",
];

/** Permissões do Núcleo, nunca cortadas por módulo. */
export const CORE_PERMISSIONS: readonly Permission[] = [
  P.ORGANIZATION_READ,
  P.ORGANIZATION_UPDATE,
  P.MEMBER_READ,
  P.MEMBER_INVITE,
  P.MEMBER_REMOVE,
  P.MEMBER_EDIT_ROLE,
  P.ROLE_READ,
  P.CATEGORY_READ,
  P.CATEGORY_WRITE,
  P.SERVICE_READ,
  P.SERVICE_WRITE,
  P.CLIENT_READ,
  P.CLIENT_WRITE,
  P.APPOINTMENT_READ,
  P.APPOINTMENT_WRITE,
  P.NOTIFICATION_READ,
];

/** Placeholders do menu sem módulo dono (Relatórios, Marketing, Configurações etc.). */
export const UNOWNED_PLACEHOLDERS: readonly string[] = [
  "clientes-aniversariantes",
  "clientes-ranking",
  "profissionais-ranking",
  "servicos-ranking",
  "rel-principais",
  "rel-dashboard",
  "rel-dre",
  "rel-rankings",
  "rel-pesquisa",
  "rel-mapa",
  "rel-retorno",
  "campanhas",
  "config-todas",
  "config-sistema",
  "config-adicionais",
];

export function isModuleId(v: string): v is ModuleId {
  return (MODULE_IDS as readonly string[]).includes(v);
}

export function moduleOfItem(itemId: string): ModuleId | null {
  for (const m of MODULES) {
    if (
      m.items.includes(itemId) ||
      m.placeholderMenuIds.includes(itemId) ||
      m.derivedMenuIds.includes(itemId)
    ) {
      return m.id;
    }
  }
  return null;
}

export function moduleOfPermission(p: string): ModuleId | null {
  for (const m of MODULES) {
    if ((m.permissions as readonly string[]).includes(p)) return m.id;
  }
  return null;
}

export function moduleLabel(id: ModuleId): string {
  return MODULE_BY_ID.get(id)?.label ?? id;
}
