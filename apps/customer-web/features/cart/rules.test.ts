import { describe, expect, it } from "vitest";
import {
  availableAreas,
  canAccessPath,
  canAddToCart,
  centsFromInput,
  homeForPermissions,
  lineTotalCents,
  maskCep,
  safeReturnTo,
  userMessage,
  validateModifierSelection,
  visibleNav,
} from "@deliup/utils";

describe("apresentação", () => {
  it("lê dinheiro brasileiro e mascara CEP", () => {
    expect(centsFromInput("1.234,50")).toBe(123450);
    expect(centsFromInput("10")).toBe(1000);
    expect(maskCep("01310100")).toBe("01310-100");
  });

  it("restringe o carrinho a uma loja e soma adicionais", () => {
    expect(canAddToCart("a", "b")).toBe("replace");
    expect(lineTotalCents(1000, [{ priceDeltaCents: 250 }], 2)).toBe(2500);
  });

  it("valida adicionais obrigatórios", () => {
    const result = validateModifierSelection([{ id: "size", name: "Tamanho", min: 1, max: 1 }], {});
    expect(result.ok).toBe(false);
  });

  it("esconde navegação sem permissão e recusa retorno externo", () => {
    expect(visibleNav([{ href: "/gestor/equipe", label: "Equipe", permission: "team.manage" }], ["orders.read"])).toEqual([]);
    expect(homeForPermissions(["orders.read"])).toBe("/gestor/pedidos");
    expect(availableAreas(["deliveries.self"]).map((area) => area.id)).toEqual(["courier"]);
    expect(canAccessPath("/admin", [], true)).toBe(true);
    expect(canAccessPath("/gestor/equipe", ["orders.read"])).toBe(false);
    expect(safeReturnTo("https://evil.test")).toBe("/");
    expect(userMessage("COUPON_INVALID")).toContain("cupom");
  });
});
