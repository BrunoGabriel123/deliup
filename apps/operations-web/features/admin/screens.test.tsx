import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlansNotice, SupportNotice } from "./screens";

describe("superfícies fora do MVP", () => {
  it("não apresenta plano como dado vivo", () => {
    render(<PlansNotice />);
    expect(screen.getByText(/não lista preços nem assinaturas fictícias/i)).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("declara que suporte não é um ticket real", () => {
    render(<SupportNotice />);
    expect(screen.getByText(/Módulo de suporte não contratado/)).toBeInTheDocument();
  });
});
