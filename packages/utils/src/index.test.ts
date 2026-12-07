import { describe, expect, it } from "vitest";
import {
  availableAreas,
  boardColumnForStatus,
  canAccessPath,
  canAddToCart,
  centsFromInput,
  formatCents,
  homeForPermissions,
  lineTotalCents,
  maskCep,
  maskPhone,
  merchantOrderActions,
  orderStatusLabel,
  rangeEndingToday,
  safeReturnTo,
  userMessage,
  validateModifierSelection,
  visibleNav,
} from "./index";

describe("dinheiro e máscaras", () => {
  it("formata centavos em real", () => {
    expect(formatCents(1990)).toBe("R$\u00a019,90");
  });

  it("lê valores brasileiros", () => {
    expect(centsFromInput("1.234,50")).toBe(123450);
    expect(centsFromInput("10")).toBe(1000);
    expect(centsFromInput("10,5")).toBe(1050);
    expect(centsFromInput("10,555")).toBeNull();
  });

  it("mascara CEP e telefone", () => {
    expect(maskCep("01310100")).toBe("01310-100");
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
  });
});

describe("carrinho de apresentação", () => {
  it("permite uma loja e pede substituição na segunda", () => {
    expect(canAddToCart(null, "a")).toBe("ok");
    expect(canAddToCart("a", "a")).toBe("ok");
    expect(canAddToCart("a", "b")).toBe("replace");
  });

  it("soma preço e adicionais sem decidir frete", () => {
    expect(lineTotalCents(1000, [{ priceDeltaCents: 200 }, { priceDeltaCents: 50 }], 2)).toBe(2500);
  });
});

describe("modificadores", () => {
  const groups = [
    { id: "size", name: "Tamanho", min: 1, max: 1 },
    { id: "extras", name: "Adicionais", min: 0, max: 2 },
  ];

  it("recusa grupo obrigatório vazio", () => {
    const result = validateModifierSelection(groups, { extras: ["bacon"] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.groupId).toBe("size");
  });

  it("aceita seleção dentro do mínimo e do máximo", () => {
    expect(validateModifierSelection(groups, { size: ["m"], extras: ["bacon"] }).ok).toBe(true);
  });
});

describe("navegação e segurança de retorno", () => {
  it("esconde itens sem permissão", () => {
    const items = visibleNav(
      [
        { href: "/gestor/pedidos", label: "Pedidos", permission: "orders.read" },
        { href: "/gestor/equipe", label: "Equipe", permission: "team.manage" },
      ],
      ["orders.read"],
    );
    expect(items.map((item) => item.href)).toEqual(["/gestor/pedidos"]);
  });

  it("escolhe a área inicial e bloqueia rota de outro perfil", () => {
    expect(homeForPermissions(["orders.read", "orders.transition"])).toBe("/gestor/pedidos");
    expect(homeForPermissions(["reports.read", "orders.read"])).toBe("/gestor/visao-geral");
    expect(availableAreas(["platform.read", "deliveries.update"]).map((area) => area.id)).toEqual([
      "courier",
      "admin",
    ]);
    expect(canAccessPath("/gestor/equipe", ["orders.read"])).toBe(false);
    expect(canAccessPath("/admin", ["orders.read"])).toBe(false);
    expect(canAccessPath("/entregador/ofertas", ["deliveries.update"])).toBe(true);
  });

  it("recusa returnTo externo", () => {
    expect(safeReturnTo("/pedidos")).toBe("/pedidos");
    expect(safeReturnTo("https://evil.test")).toBe("/");
    expect(safeReturnTo("//evil.test")).toBe("/");
  });

  it("traduz códigos conhecidos e mantém fallback", () => {
    expect(userMessage("COUPON_INVALID")).toContain("cupom");
    expect(userMessage("SOMETHING_NEW", "Tente de novo.")).toBe("Tente de novo.");
  });
});

describe("pedidos", () => {
  it("rotula status e agrupa o quadro", () => {
    expect(orderStatusLabel("PREPARING")).toBe("Em preparo");
    expect(boardColumnForStatus("AWAITING_CONFIRMATION")).toBe("new");
    expect(boardColumnForStatus("DELIVERED")).toBe("done");
    expect(merchantOrderActions("CONFIRMED")).toEqual(["start", "reject"]);
    expect(merchantOrderActions("READY")).toEqual([]);
  });

  it("monta intervalo inclusive", () => {
    expect(rangeEndingToday(7, new Date(2026, 11, 7))).toEqual({
      from: "2026-12-01",
      to: "2026-12-07",
    });
  });
});
