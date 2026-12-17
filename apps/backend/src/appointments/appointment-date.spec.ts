import { localClock, parseLocalDay, sameLocalTimeOn } from "./appointment-date";
import { SchedulingError } from "./scheduling-guard";

const SP = "America/Sao_Paulo";
/** 18/12/2026 (sexta) às 16:00 em São Paulo = 19:00 UTC. */
const SEXTA_16H = new Date("2026-12-18T19:00:00.000Z");

describe("261217-dat — data local do atendimento", () => {
  it("lê a hora local no fuso da org, não a do servidor", () => {
    expect(localClock(SEXTA_16H, SP)).toEqual({
      hour: 16,
      minute: 0,
      second: 0,
    });
    expect(localClock(SEXTA_16H, "UTC")).toEqual({
      hour: 19,
      minute: 0,
      second: 0,
    });
  });

  it("move para o dia seguinte mantendo as 16:00 locais", () => {
    expect(sameLocalTimeOn(SEXTA_16H, "2026-12-19", SP).toISOString()).toBe(
      "2026-12-19T19:00:00.000Z",
    );
  });

  it("vai e volta no tempo: mês e ano anteriores também valem", () => {
    expect(sameLocalTimeOn(SEXTA_16H, "2027-01-02", SP).toISOString()).toBe(
      "2027-01-02T19:00:00.000Z",
    );
    expect(sameLocalTimeOn(SEXTA_16H, "2026-11-30", SP).toISOString()).toBe(
      "2026-11-30T19:00:00.000Z",
    );
  });

  it("guarda os minutos quebrados (11:30 continua 11:30)", () => {
    const onzeTrinta = new Date("2026-12-18T14:30:00.000Z");
    expect(sameLocalTimeOn(onzeTrinta, "2026-12-19", SP).toISOString()).toBe(
      "2026-12-19T14:30:00.000Z",
    );
  });

  it("fuso com horário de verão: a hora local manda, não as 24h", () => {
    // Nova York entra no horário de verão em 14/03/2027; 13/03 10:00 é -05:00 e
    // 15/03 10:00 é -04:00, então o salto não é de 24 horas redondas.
    const ny = "America/New_York";
    const sabado10h = new Date("2027-03-13T15:00:00.000Z");
    expect(localClock(sabado10h, ny).hour).toBe(10);
    const segunda = sameLocalTimeOn(sabado10h, "2027-03-15", ny);
    expect(segunda.toISOString()).toBe("2027-03-15T14:00:00.000Z");
    expect(localClock(segunda, ny).hour).toBe(10);
  });

  it("recusa data que não existe no calendário", () => {
    expect(() => parseLocalDay("2026-02-31")).toThrow(SchedulingError);
    expect(() => parseLocalDay("18/12/2026")).toThrow(SchedulingError);
    expect(() => parseLocalDay("")).toThrow(SchedulingError);
    expect(parseLocalDay("2026-12-19")).toEqual({ y: 2026, m: 12, d: 19 });
  });
});
