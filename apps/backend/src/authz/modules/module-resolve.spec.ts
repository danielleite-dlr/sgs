import { ALL_MODULES } from "./module-catalog";
import {
  applyModuleChange,
  blockedByModules,
  closeModules,
  dependentsOf,
  effectiveModules,
} from "./module-resolve";

describe("13 — resolução de módulos", () => {
  it("grupo sem exceções", () => {
    expect([...effectiveModules(["comanda", "financeiro"], [])]).toEqual([
      "comanda",
      "financeiro",
    ]);
  });

  it("exceção desligada tira o módulo", () => {
    const r = effectiveModules(ALL_MODULES, [
      { moduleId: "comercial", enabled: false },
    ]);
    expect(r.has("comercial")).toBe(false);
    expect(r.size).toBe(9);
  });

  it("exceção ligada sem base cai no fechamento", () => {
    const r = effectiveModules(
      ["comanda"],
      [{ moduleId: "contratos", enabled: true }],
    );
    expect([...r]).toEqual(["comanda"]);
  });

  it("ids desconhecidos são ignorados", () => {
    const r = effectiveModules(
      ["eventos", "contratos", "xyz"],
      [{ moduleId: "abc", enabled: true }],
    );
    expect([...r]).toEqual(["eventos", "contratos"]);
  });

  it("override repetido usa o último", () => {
    const r = effectiveModules(
      ["pacotes"],
      [
        { moduleId: "pacotes", enabled: false },
        { moduleId: "pacotes", enabled: true },
      ],
    );
    expect(r.has("pacotes")).toBe(true);
  });

  it("closeModules", () => {
    expect(closeModules(["contratos", "comissoes"]).size).toBe(0);
    expect([...closeModules(["eventos", "contratos"])]).toEqual([
      "eventos",
      "contratos",
    ]);
  });

  it("dependentsOf", () => {
    expect(dependentsOf("eventos")).toEqual(["contratos"]);
    expect(dependentsOf("comanda")).toEqual(["comissoes"]);
    expect(dependentsOf("pacotes")).toEqual([]);
  });

  it("applyModuleChange desligando o base cascateia o dependente", () => {
    const r = applyModuleChange(
      ["comanda", "comissoes", "eventos", "contratos"],
      ["eventos", "contratos", "comissoes"],
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect([...r.next]).toEqual(["eventos", "contratos"]);
      expect(r.cascaded).toEqual([
        { moduleId: "comissoes", because: "comanda" },
      ]);
      expect(r.turningOff).toEqual(["comanda", "comissoes"]);
      expect(r.turningOn).toEqual([]);
    }
  });

  it("applyModuleChange ligando dependente sem base dá erro", () => {
    const r = applyModuleChange([], ["contratos"]);
    expect(r).toEqual({
      ok: false,
      error: {
        code: "DEPENDENCY_REQUIRED",
        moduleId: "contratos",
        requires: "eventos",
        message: "Ligue Eventos e noivas antes de ligar Contratos.",
      },
    });
  });

  it("applyModuleChange turningOn", () => {
    const r = applyModuleChange(
      ["pacotes"],
      ["pacotes", "produtos", "comercial"],
    );
    expect(r.ok && r.turningOn).toEqual(["produtos", "comercial"]);
  });

  it("blockedByModules", () => {
    const b = blockedByModules(
      new Set(["comanda", "financeiro", "comissoes", "produtos", "pacotes"]),
    );
    expect(b.items.has("noivas")).toBe(true);
    expect(b.items.has("contratos")).toBe(true);
    expect(b.items.has("comercial-leads")).toBe(true);
    expect(b.permissions.has("bridal.read")).toBe(true);
    expect(b.permissions.has("contract.read")).toBe(true);
    expect(b.permissions.has("commercial.read")).toBe(true);
    expect(b.permissions.has("client.read")).toBe(false);
    expect(b.disabled).toEqual([
      "eventos",
      "contratos",
      "comercial",
      "prontuario",
      "anamnese",
    ]);
  });
});
