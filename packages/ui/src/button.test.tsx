import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { EmptyState } from "./display";

describe("Button", () => {
  it("marca o estado de envio", () => {
    render(<Button loading>Salvar</Button>);
    expect(screen.getByRole("button", { name: "Salvar" })).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("EmptyState", () => {
  it("mostra o próximo passo sem inventar dados", () => {
    render(<EmptyState title="Nenhum restaurante por aqui" description="Troque o CEP ou tente outra busca." />);
    expect(screen.getByRole("heading", { name: "Nenhum restaurante por aqui" })).toBeInTheDocument();
  });
});
