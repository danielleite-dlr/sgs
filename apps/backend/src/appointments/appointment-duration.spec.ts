import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  parseDurationMinutes,
} from "./appointment-duration";
import { SchedulingError } from "./scheduling-guard";

function error(value: unknown): SchedulingError {
  try {
    parseDurationMinutes(value);
  } catch (err) {
    return err as SchedulingError;
  }
  throw new Error("esperava erro");
}

describe("parseDurationMinutes", () => {
  it("aceita os minutos do pedido (30 e 40) sem exigir múltiplo da grade", () => {
    expect(parseDurationMinutes(30)).toBe(30);
    expect(parseDurationMinutes(40)).toBe(40);
  });

  it("aceita os extremos da faixa", () => {
    expect(parseDurationMinutes(MIN_DURATION_MINUTES)).toBe(MIN_DURATION_MINUTES);
    expect(parseDurationMinutes(MAX_DURATION_MINUTES)).toBe(MAX_DURATION_MINUTES);
  });

  it("aceita número em texto (o GraphQL já entrega Int, mas o front digita)", () => {
    expect(parseDurationMinutes("45")).toBe(45);
  });

  it("recusa curto demais, longo demais, fracionado e não número", () => {
    expect(error(MIN_DURATION_MINUTES - 1).code).toBe("INVALID_DURATION");
    expect(error(MIN_DURATION_MINUTES - 1).field).toBe("durationMinutes");
    expect(error(MAX_DURATION_MINUTES + 1).code).toBe("INVALID_DURATION");
    expect(error(0).code).toBe("INVALID_DURATION");
    expect(error(-30).code).toBe("INVALID_DURATION");
    expect(error(40.5).code).toBe("INVALID_DURATION");
    expect(error("meia hora").code).toBe("INVALID_DURATION");
    expect(error(null).code).toBe("INVALID_DURATION");
    expect(error(undefined).code).toBe("INVALID_DURATION");
  });
});
