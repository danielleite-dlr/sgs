/**
 * Catálogo de itens de acesso (fase 10 — permissões por pessoa).
 *
 * - `id` é o mesmo id do submenu em `apps/frontend/src/components/layout/menu-config.ts`
 *   (o spec de paridade garante que os dois lados não divergem).
 * - `requires` define o PADRÃO de cada papel: o item fica ligado quando
 *   `requires ⊆ permissões do papel`.
 * - `managerPermissions` é o que quem GANHA o item passa a poder (igual ao Gerente).
 * - Ao ligar uma flag de placeholder do menu, o MESMO commit deve adicionar o
 *   item aqui (e tirá-lo de `PLACEHOLDER_MENU_IDS`), senão o spec de paridade quebra.
 *
 * Domínio puro: sem I/O, sem Nest, sem Prisma.
 */
import { PERMISSIONS as P, type Permission } from '../permissions.catalog';

export type AccessGroupId =
  | 'agenda'
  | 'clientes'
  | 'profissionais'
  | 'servicos'
  | 'produtos'
  | 'pacotes'
  | 'categorias'
  | 'financeiro'
  | 'eventos'
  | 'comercial'
  | 'clinica';

export interface AccessItemDef {
  id: string;
  label: string;
  group: AccessGroupId;
  groupLabel: string;
  requires: readonly Permission[];
  managerPermissions: readonly Permission[];
  /**
   * false = só o ADMIN liga para ATTENDANT/PROFESSIONAL (D-09; quick 261209-adm).
   * Gerente — e quem ganhou o item — não concede.
   */
  grantable: boolean;
}

export const ACCESS_ITEMS: readonly AccessItemDef[] = [
  {
    id: 'agenda',
    label: 'Agenda',
    group: 'agenda',
    groupLabel: 'Agenda',
    requires: [P.APPOINTMENT_READ],
    managerPermissions: [
      P.APPOINTMENT_READ,
      P.APPOINTMENT_WRITE,
      P.CLIENT_READ,
      P.CLIENT_WRITE,
    ],
    grantable: true,
  },
  // Fase 12.1 (D-03): item de AÇÃO, não é folha do menu. Aparece na tela de permissões por usuário.
  {
    id: 'conceder-desconto',
    label: 'Conceder desconto',
    group: 'agenda',
    groupLabel: 'Agenda',
    requires: [P.COMANDA_DISCOUNT],
    managerPermissions: [P.COMANDA_DISCOUNT],
    grantable: true,
  },
  {
    id: 'clientes-todos',
    label: 'Todos os clientes',
    group: 'clientes',
    groupLabel: 'Clientes',
    requires: [P.CLIENT_READ],
    managerPermissions: [P.CLIENT_READ, P.CLIENT_WRITE],
    grantable: true,
  },
  {
    id: 'profissionais-todos',
    label: 'Todos os profissionais',
    group: 'profissionais',
    groupLabel: 'Profissionais',
    requires: [P.MEMBER_READ],
    managerPermissions: [P.MEMBER_READ],
    grantable: true,
  },
  {
    id: 'profissionais-perfis',
    label: 'Perfis de acesso',
    group: 'profissionais',
    groupLabel: 'Profissionais',
    requires: [P.MEMBER_EDIT_ROLE],
    managerPermissions: [P.MEMBER_EDIT_ROLE],
    grantable: false,
  },
  {
    id: 'servicos-todos',
    label: 'Todos os serviços',
    group: 'servicos',
    groupLabel: 'Serviços',
    requires: [P.SERVICE_READ],
    managerPermissions: [P.SERVICE_READ, P.SERVICE_WRITE, P.CATEGORY_READ],
    grantable: true,
  },
  {
    id: 'produtos-todos',
    label: 'Todos os produtos',
    group: 'produtos',
    groupLabel: 'Produtos',
    requires: [P.PRODUCT_READ],
    managerPermissions: [
      P.PRODUCT_READ,
      P.PRODUCT_WRITE,
      P.PRODUCT_ADJUST_STOCK,
    ],
    grantable: true,
  },
  {
    id: 'pacotes-todos',
    label: 'Pacotes cadastrados',
    group: 'pacotes',
    groupLabel: 'Pacotes',
    requires: [P.PACKAGE_READ],
    managerPermissions: [P.PACKAGE_READ, P.PACKAGE_WRITE, P.SERVICE_READ],
    grantable: true,
  },
  {
    id: 'categorias',
    label: 'Categorias',
    group: 'categorias',
    groupLabel: 'Categorias',
    requires: [P.CATEGORY_READ],
    managerPermissions: [P.CATEGORY_READ, P.CATEGORY_WRITE],
    grantable: true,
  },
  {
    id: 'fin-controle',
    label: 'Controle de entrada e saída',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.FINANCIAL_READ],
    managerPermissions: [P.FINANCIAL_READ],
    grantable: true,
  },
  {
    id: 'fin-previsao',
    label: 'Previsão de caixa',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.FINANCIAL_READ],
    managerPermissions: [P.FINANCIAL_READ],
    grantable: true,
  },
  {
    id: 'fin-despesas-fixas',
    label: 'Despesas fixas',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.FINANCIAL_READ],
    managerPermissions: [P.FINANCIAL_READ, P.FINANCIAL_EXPENSE_WRITE],
    grantable: true,
  },
  {
    id: 'fin-comissoes',
    label: 'Comissões calculadas',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.COMMISSION_RECORD_READ],
    managerPermissions: [P.COMMISSION_RECORD_READ],
    grantable: true,
  },
  {
    id: 'fin-credito',
    label: 'Crédito de cliente',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.CREDIT_READ],
    managerPermissions: [P.CREDIT_READ, P.CREDIT_ADJUST, P.CLIENT_READ],
    grantable: true,
  },
  {
    id: 'fin-comandas',
    label: 'Comandas',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.COMANDA_READ],
    managerPermissions: [
      P.COMANDA_READ,
      P.COMANDA_WRITE,
      P.COMANDA_CLOSE,
      P.COMANDA_REOPEN,
      // Quick 261217-exc: excluir NÃO mora aqui. Atendente e Profissional têm
      // comanda.read, então 'fin-comandas' já nasce ligado para eles e item ligado por
      // padrão entrega só as permissões do papel — a linha seria código morto (mesma
      // armadilha do 261217-cct). Excluir é o item de ação 'excluir-comanda'.
      P.CLIENT_READ,
      P.CLIENT_WRITE,
    ],
    grantable: true,
  },
  // Quick 261217-exc: item de AÇÃO, não é folha do menu (como 'conceder-desconto' e
  // 'criar-contrato'). Exige comanda.delete, que só Admin e Gerente têm por papel: para
  // Atendente e Profissional o item nasce DESLIGADO e, por isso, pode ser concedido.
  {
    id: 'excluir-comanda',
    label: 'Excluir comanda',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.COMANDA_DELETE],
    managerPermissions: [P.COMANDA_DELETE],
    grantable: true,
  },
  {
    id: 'fin-regras-comissao',
    label: 'Regras de comissão',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    requires: [P.COMMISSION_READ],
    managerPermissions: [P.COMMISSION_READ],
    grantable: true,
  },
  {
    id: 'noivas',
    label: 'Grupos de Noivas',
    group: 'eventos',
    groupLabel: 'Eventos',
    requires: [P.BRIDAL_READ],
    managerPermissions: [
      P.BRIDAL_READ,
      P.BRIDAL_WRITE,
      P.BRIDAL_AI_SUGGEST,
      P.BRIDAL_SCHEDULE_OVERRIDE,
      P.APPOINTMENT_READ,
      P.APPOINTMENT_WRITE,
      P.CONTRACT_READ,
    ],
    grantable: true,
  },
  {
    id: 'contratos',
    label: 'Contratos',
    group: 'eventos',
    groupLabel: 'Eventos',
    requires: [P.CONTRACT_READ],
    // Quick 261217-cct: criar/editar saiu daqui e virou o item 'criar-contrato'.
    managerPermissions: [
      P.CONTRACT_READ,
      P.CONTRACT_PAYMENT,
      P.CONTRACT_CANCEL,
      P.BRIDAL_READ,
    ],
    grantable: true,
  },
  // Quick 261217-cct: item de AÇÃO, não é folha do menu (como 'conceder-desconto').
  // Atendente tem contract.read, então 'contratos' já nasce ligado e nunca podia ser
  // ganho; sem este item não havia como o Admin liberar a criação de contrato.
  {
    id: 'criar-contrato',
    label: 'Criar e editar contrato',
    group: 'eventos',
    groupLabel: 'Eventos',
    requires: [P.CONTRACT_WRITE],
    managerPermissions: [P.CONTRACT_WRITE],
    grantable: true,
  },
  {
    id: 'comercial-painel',
    label: 'Painel comercial',
    group: 'comercial',
    groupLabel: 'Comercial',
    requires: [P.COMMERCIAL_READ],
    managerPermissions: [P.COMMERCIAL_READ],
    grantable: true,
  },
  {
    id: 'comercial-leads',
    label: 'Leads',
    group: 'comercial',
    groupLabel: 'Comercial',
    requires: [P.COMMERCIAL_READ],
    managerPermissions: [
      P.COMMERCIAL_READ,
      P.COMMERCIAL_WRITE,
      P.COMMERCIAL_MANAGE,
    ],
    grantable: true,
  },
  {
    id: 'comercial-pipeline',
    label: 'Pipeline',
    group: 'comercial',
    groupLabel: 'Comercial',
    requires: [P.COMMERCIAL_READ],
    managerPermissions: [
      P.COMMERCIAL_READ,
      P.COMMERCIAL_WRITE,
      P.COMMERCIAL_MANAGE,
    ],
    grantable: true,
  },
  {
    id: 'comercial-lembretes',
    label: 'Lembretes',
    group: 'comercial',
    groupLabel: 'Comercial',
    requires: [P.COMMERCIAL_READ],
    managerPermissions: [P.COMMERCIAL_READ, P.COMMERCIAL_WRITE],
    grantable: true,
  },
  {
    id: 'comercial-relatorios',
    label: 'Relatórios',
    group: 'comercial',
    groupLabel: 'Comercial',
    requires: [P.COMMERCIAL_READ, P.COMMERCIAL_MANAGE],
    managerPermissions: [P.COMMERCIAL_READ, P.COMMERCIAL_MANAGE],
    grantable: true,
  },
  {
    id: 'comercial-config',
    label: 'Etapas e formulário',
    group: 'comercial',
    groupLabel: 'Comercial',
    requires: [P.COMMERCIAL_READ, P.COMMERCIAL_MANAGE],
    managerPermissions: [
      P.COMMERCIAL_READ,
      P.COMMERCIAL_WRITE,
      P.COMMERCIAL_MANAGE,
    ],
    grantable: true,
  },
  // Fase 14: clínica de estética. Prontuário e anamnese são dado de saúde
  // (LGPD art. 11): quem ganha o item vê o histórico clínico das clientes.
  {
    id: 'prontuario',
    label: 'Prontuários',
    group: 'clinica',
    groupLabel: 'Clínica',
    requires: [P.CLINICAL_READ],
    managerPermissions: [P.CLINICAL_READ, P.CLINICAL_WRITE, P.CLIENT_READ],
    grantable: true,
  },
  {
    id: 'anamnese-fichas',
    label: 'Fichas de anamnese',
    group: 'clinica',
    groupLabel: 'Clínica',
    requires: [P.ANAMNESIS_READ],
    managerPermissions: [P.ANAMNESIS_READ, P.ANAMNESIS_WRITE, P.CLIENT_READ],
    grantable: true,
  },
  {
    id: 'anamnese-modelos',
    label: 'Modelos de anamnese',
    group: 'clinica',
    groupLabel: 'Clínica',
    requires: [P.ANAMNESIS_READ, P.ANAMNESIS_MANAGE],
    managerPermissions: [
      P.ANAMNESIS_READ,
      P.ANAMNESIS_WRITE,
      P.ANAMNESIS_MANAGE,
    ],
    grantable: true,
  },
];

export type AccessItemId = string;

export const ACCESS_ITEM_IDS: ReadonlySet<string> = new Set(
  ACCESS_ITEMS.map((i) => i.id),
);

/** Folhas do menu que nunca são controladas (sempre visíveis). */
export const ALWAYS_ON_MENU_IDS = ['home'] as const;

/**
 * Folhas do menu sem item próprio: aparecem quando algum outro item está ligado
 * (`accessAny` no menu-config.ts). Extensão WhatsApp = Leads ou Pipeline.
 */
export const DERIVED_MENU_IDS: readonly string[] = ['comercial-whatsapp'];

/** Itens de ação (fase 12.1): estão no catálogo de acesso mas não são folhas do menu. */
export const NON_MENU_ACCESS_IDS: readonly string[] = [
  'conceder-desconto',
  'criar-contrato',
  'excluir-comanda',
];

/** Folhas do menu com a flag desligada (placeholders): ficam fora do catálogo. */
export const PLACEHOLDER_MENU_IDS: readonly string[] = [
  'clientes-aniversariantes',
  'clientes-ranking',
  'profissionais-ranking',
  'servicos-ranking',
  'produtos-ranking',
  'fin-caixa',
  'fin-pagamento-prof',
  'fin-fluxo',
  'fin-despesas',
  'fin-clientes-debito',
  'fin-contas',
  'fin-exportacao',
  'fin-antecipacao',
  'fin-motivos',
  'rel-principais',
  'rel-dashboard',
  'rel-dre',
  'rel-rankings',
  'rel-pesquisa',
  'rel-mapa',
  'rel-retorno',
  'campanhas',
  'config-todas',
  'config-sistema',
  'config-adicionais',
];

export type AccessGateName =
  | 'CLIENTES_REF'
  | 'CATALOGO_REF'
  | 'NOIVAS_CONTRATOS'
  | 'COMERCIAL_NEGOCIOS'
  | 'ANAMNESE';

/**
 * Porteiros nomeados: leitura de dados de referência = OU entre o dono do dado
 * e os itens que o consomem.
 */
export const ACCESS_GATES: Record<AccessGateName, readonly string[]> = {
  CLIENTES_REF: [
    'clientes-todos',
    'agenda',
    'fin-comandas',
    'fin-credito',
    'noivas',
    'contratos',
    'comercial-leads',
    'comercial-pipeline',
    'prontuario',
    'anamnese-fichas',
  ],
  CATALOGO_REF: [
    'servicos-todos',
    'produtos-todos',
    'pacotes-todos',
    'categorias',
    'fin-regras-comissao',
    'agenda',
    'fin-comandas',
    'noivas',
    'contratos',
    'comercial-leads',
    'comercial-pipeline',
  ],
  NOIVAS_CONTRATOS: ['noivas', 'contratos'],
  COMERCIAL_NEGOCIOS: ['comercial-leads', 'comercial-pipeline'],
  // Preencher a ficha exige ler o modelo: quem tem só Fichas também lê modelos.
  ANAMNESE: ['anamnese-fichas', 'anamnese-modelos'],
};
