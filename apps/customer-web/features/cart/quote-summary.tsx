import type { Quote } from "@deliup/contracts";
import { Money } from "@deliup/ui";

export function QuoteSummary({
  estimateCents,
  quote,
  minimumOrderCents,
}: {
  estimateCents: number;
  quote?: Quote | null;
  minimumOrderCents?: number | null;
}) {
  if (!quote) {
    return (
      <div className="grid gap-2 text-sm">
        <div className="flex justify-between">
          <span>Subtotal estimado</span>
          <Money cents={estimateCents} />
        </div>
        <p className="text-ink-soft">Frete, cupom e total entram quando o servidor confirmar o pedido.</p>
        {minimumOrderCents ? (
          <p className="text-ink-soft">
            Pedido mínimo da loja: <Money cents={minimumOrderCents} />
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd><Money cents={quote.subtotalCents} /></dd>
      </div>
      <div className="flex justify-between">
        <dt>Descontos</dt>
        <dd><Money cents={quote.discountCents} /></dd>
      </div>
      <div className="flex justify-between">
        <dt>Entrega</dt>
        <dd><Money cents={quote.deliveryFeeCents} /></dd>
      </div>
      <div className="flex justify-between text-base font-semibold">
        <dt>Total confirmado pelo servidor</dt>
        <dd><Money cents={quote.totalCents} /></dd>
      </div>
      {!quote.minimumMet ? <p className="text-warning">O pedido ainda não atingiu o mínimo da loja.</p> : null}
      {quote.unavailableReason ? <p className="text-danger">{quote.unavailableReason}</p> : null}
    </dl>
  );
}
