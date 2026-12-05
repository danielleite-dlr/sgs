import { ALL_MODULES, type ModuleId } from "../authz/modules/module-catalog";
import { maskAppointmentForModules } from "./appointment-modules";

const base = {
  id: "a1",
  status: "scheduled",
  comandaId: "c1",
  comandaCode: "C-1",
  comandaStatus: "open",
  depositAmount: "30.00",
  bridalGroupId: "g1",
  bridalGroupName: "Noiva Ana",
  bridalEventKind: "wedding",
  bridalRole: "bride",
  bridalGroup: { name: "Noiva Ana", eventKind: "wedding" },
};

const without = (...off: ModuleId[]) =>
  new Set([...ALL_MODULES].filter((m) => !off.includes(m)));

describe("maskAppointmentForModules", () => {
  it("com todos os módulos devolve os mesmos valores", () => {
    expect(maskAppointmentForModules(base, ALL_MODULES)).toEqual(base);
  });

  it("sem comanda esconde comanda e sinal", () => {
    const r = maskAppointmentForModules(base, without("comanda"));
    expect(r).toMatchObject({
      comandaId: null,
      comandaCode: null,
      comandaStatus: null,
      depositAmount: "0.00",
      bridalGroupId: "g1",
      id: "a1",
      status: "scheduled",
    });
  });

  it("sem eventos esconde o grupo de noiva", () => {
    const r = maskAppointmentForModules(base, without("eventos"));
    expect(r).toMatchObject({
      bridalGroupId: null,
      bridalGroupName: null,
      bridalEventKind: null,
      bridalRole: null,
      bridalGroup: null,
      comandaId: "c1",
      depositAmount: "30.00",
    });
  });
});
