import type { ModuleId } from "../authz/modules/module-catalog";

/** Fase 13 (D-20): mensagens da agenda quando um módulo está desligado. */
export const AGENDA_MODULE_MESSAGES = {
  deposit:
    "Sinal não está disponível: Comanda e caixa está desligado para a empresa.",
  discount:
    "Desconto não está disponível: Comanda e caixa está desligado para a empresa.",
  packageNoComanda:
    "Pacote não está disponível: Comanda e caixa está desligado para a empresa.",
  packageOff: "Pacotes está desligado para a empresa.",
  bridal: "Eventos e noivas está desligado para a empresa.",
  completeWithComanda: "Para concluir o atendimento, feche a comanda.",
} as const;

/**
 * Esconde do Appointment serializado o que é de módulo desligado. Os dados
 * continuam no banco e voltam ao religar (D-03).
 */
export function maskAppointmentForModules<T extends Record<string, unknown>>(
  a: T,
  modules: ReadonlySet<ModuleId>,
): T {
  let out: Record<string, unknown> = a;
  if (!modules.has("comanda")) {
    out = {
      ...out,
      comandaId: null,
      comandaCode: null,
      comandaStatus: null,
      comanda: null,
      depositAmount: "0.00",
    };
  }
  if (!modules.has("eventos")) {
    out = {
      ...out,
      bridalGroupId: null,
      bridalGroupName: null,
      bridalEventKind: null,
      bridalRole: null,
      bridalGroup: null,
    };
  }
  return out as T;
}
