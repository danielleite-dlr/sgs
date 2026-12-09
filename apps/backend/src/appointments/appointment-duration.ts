import { SchedulingError } from "./scheduling-guard";

/** Quick 261209-dur: faixa aceita ao ajustar a duração de um atendimento já agendado. */
export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 720;

const invalid = (message: string) =>
  new SchedulingError("INVALID_DURATION", message, "durationMinutes");

/**
 * Minutos válidos para a duração do atendimento. Aceita qualquer inteiro na faixa
 * (40 min é o caso do pedido); a grade de 30 min desenha o cartão por minuto, então
 * não há exigência de múltiplo.
 */
export function parseDurationMinutes(value: unknown): number {
  const minutes = typeof value === "string" ? Number(value) : value;
  if (typeof minutes !== "number" || !Number.isInteger(minutes)) {
    throw invalid("Informe a duração em minutos.");
  }
  if (minutes < MIN_DURATION_MINUTES) {
    throw invalid(`A duração mínima é de ${MIN_DURATION_MINUTES} minutos.`);
  }
  if (minutes > MAX_DURATION_MINUTES) {
    throw invalid(
      `A duração máxima é de ${MAX_DURATION_MINUTES / 60} horas.`,
    );
  }
  return minutes;
}
