/** Quick 261209-log: rótulos e recortes de tempo da tela de logs. */

/**
 * Nome da ação em português. Chave desconhecida cai no próprio código: log novo
 * aparece na tela no mesmo dia em que é gravado, sem esperar tradução.
 */
export const ACTION_LABELS: Record<string, string> = {
  'appointment.create': 'Agendamento criado',
  'appointment.cancel': 'Agendamento cancelado',
  'appointment.move': 'Agendamento movido',
  'appointment.duration': 'Duração ajustada',
  'comanda.close': 'Comanda fechada',
  'comanda.reopen': 'Comanda reaberta',
  'comanda.payment.add': 'Pagamento lançado',
  'comanda.payment.remove': 'Pagamento removido',
  'service.price.update': 'Preço de serviço alterado',
  'credit.adjust': 'Crédito de cliente ajustado',
  'contract.accept': 'Contrato aceito',
  'contract.cancel': 'Contrato cancelado',
  'contract.payment': 'Pagamento de contrato',
  'contract.payment.reverse': 'Pagamento de contrato estornado',
  'contract.settings.update': 'Configuração de contrato alterada',
  'contract.letterhead.updated': 'Papel timbrado atualizado',
  'contract.letterhead.removed': 'Papel timbrado removido',
  'member.access.update': 'Acesso de pessoa alterado',
  'member.access.reset': 'Acesso de pessoa restaurado',
  'member.delete_permanent': 'Pessoa excluída',
  'bridal.timeline.override': 'Cronograma de noiva forçado',
  'bridal.assistant.set': 'Assistente definida',
  'bridal.assistant.clear': 'Assistente removida',
  'bridal.assistant.rate.update': 'Valor da assistente alterado',
  'package.timeline.set': 'Cronograma do pacote definido',
  group_modules_changed: 'Módulos do grupo alterados',
  org_group_changed: 'Grupo da empresa alterado',
  org_module_override_set: 'Exceção de módulo da empresa',
  granted: 'Acesso de plataforma concedido',
  removed: 'Acesso de plataforma removido',
};

export function describeAction(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

export const KIND_LABELS: Record<string, string> = {
  server_error: 'Erro do servidor',
  client_error: 'Quebra na tela',
  auth: 'Acesso',
};

export function describeKind(kind: string): string {
  return KIND_LABELS[kind] ?? kind;
}

/** Códigos de acesso que não são falha: entrou e pronto. */
export function isAuthSuccess(code: string | null): boolean {
  return code === 'LOGIN_OK';
}

export type PeriodPreset = 'hoje' | '7d' | '30d' | 'tudo';

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  hoje: 'Hoje',
  '7d': '7 dias',
  '30d': '30 dias',
  tudo: 'Tudo',
};

/**
 * Início do recorte, em instante. `tudo` devolve null (sem filtro); os demais
 * contam do começo do dia local, para "hoje" ser o dia da pessoa e não 24h atrás.
 */
export function periodFrom(preset: PeriodPreset, now = new Date()): string | null {
  if (preset === 'tudo') return null;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === '7d') start.setDate(start.getDate() - 6);
  if (preset === '30d') start.setDate(start.getDate() - 29);
  return start.toISOString();
}

/** "09/12 15:42" — data curta, que é como se lê uma lista de log. */
export function formatLogTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const hora = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dia}/${mes} ${hora}:${min}`;
}

/** Metadata em uma linha legível; objeto vazio devolve string vazia. */
export function summarizeMetadata(metadata: Record<string, unknown>): string {
  const pares = Object.entries(metadata ?? {});
  if (pares.length === 0) return '';
  return pares
    .map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}
