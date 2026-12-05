import type { ModuleInfo } from '../lib/module-state';

/** Os 8 módulos como o servidor devolve em adminModules (ordem do catálogo). */
export const MODULES: ModuleInfo[] = [
  { id: 'comanda', label: 'Comanda e caixa', requires: [] },
  { id: 'financeiro', label: 'Financeiro', requires: [] },
  { id: 'comissoes', label: 'Comissões', requires: ['comanda'] },
  { id: 'produtos', label: 'Produtos e estoque', requires: [] },
  { id: 'pacotes', label: 'Pacotes', requires: [] },
  { id: 'eventos', label: 'Eventos e noivas', requires: [] },
  { id: 'contratos', label: 'Contratos', requires: ['eventos'] },
  { id: 'comercial', label: 'Comercial', requires: [] },
];

export const ALL_IDS = MODULES.map((m) => m.id);
