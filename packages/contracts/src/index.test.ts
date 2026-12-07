import { describe, expect, it } from "vitest";
import { menuProductSchema, registerBodySchema } from "./index";

describe("contratos", () => {
  it("recusa cadastro com senha curta", () => {
    const parsed = registerBodySchema.safeParse({
      name: "Ana",
      email: "ana@example.com",
      password: "curta",
    });
    expect(parsed.success).toBe(false);
  });

  it("aceita produto com adicional obrigatório", () => {
    const parsed = menuProductSchema.safeParse({
      id: "p1",
      categoryId: "c1",
      name: "Bowl",
      priceCents: 3200,
      available: true,
      modifierGroups: [
        {
          id: "size",
          name: "Tamanho",
          required: true,
          min: 1,
          max: 1,
          options: [{ id: "m", name: "Médio", priceDeltaCents: 0, available: true }],
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });
});
