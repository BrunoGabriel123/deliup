import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuoteSummary } from "./quote-summary";

describe("QuoteSummary", () => {
  it("mostra o total do servidor e não o subtotal estimado", () => {
    render(
      <QuoteSummary
        estimateCents={1000}
        quote={{
          subtotalCents: 1800,
          discountCents: 300,
          deliveryFeeCents: 600,
          totalCents: 2100,
          minimumMet: true,
          currency: "BRL",
        }}
      />,
    );
    expect(screen.getByText("Total confirmado pelo servidor")).toBeInTheDocument();
    expect(screen.getByText("R$\u00a021,00")).toBeInTheDocument();
    expect(screen.queryByText("Subtotal estimado")).not.toBeInTheDocument();
  });
});
