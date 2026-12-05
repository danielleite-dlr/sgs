/** Ids estáveis dos módulos (iguais a apps/backend/src/authz/modules/module-catalog.ts). */
export const MODULE_IDS = [
  'comanda',
  'financeiro',
  'comissoes',
  'produtos',
  'pacotes',
  'eventos',
  'contratos',
  'comercial',
] as const;
export type ModuleId = (typeof MODULE_IDS)[number];
