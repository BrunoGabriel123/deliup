# Regras de negócio

- O carrinho pertence a um único restaurante. Outro restaurante exige substituição explícita.
- Tamanhos são grupos de modificadores obrigatórios, não uma entidade de variante.
- O quote usa o corpo enviado ou, na ausência de itens, o carrinho salvo. O preço unitário vem do banco.
- Pedido mínimo compara o subtotal antes do desconto e antes da taxa.
- Cupom percentual da interface usa pontos: `10` vira `1000` basis points. Cupom fixo usa centavos.
- Checkout exige e-mail confirmado e `Idempotency-Key`. A mesma chave e o mesmo corpo devolvem a mesma resposta. Corpo diferente conflita.
- Pagamento simulado `DECLINED` grava `CheckoutAttempt` e responde 402, sem `Order`.
- `PENDING` cria o pedido em `CREATED`, fora da fila da cozinha. Depois do prazo `PAYMENT_PENDING_TIMEOUT_MINUTES`, o sistema cancela com `PAYMENT_TIMEOUT`.
- `APPROVED` cria o pedido em `AWAITING_CONFIRMATION`.
- Retirada vai de `READY` para `DELIVERED` e não passa por `OUT_FOR_DELIVERY`.
- Recusar depois da confirmação vira `CANCELLED`, porque a máquina de estados não permite `REJECTED` nesse ponto.
- Cancelamento antes do preparo reembolsa. Durante o preparo ou a entrega, o reembolso fica pendente.
- `PAYMENT_TIMEOUT` e `PAYMENT_DECLINED` ficam de fora da taxa de cancelamento.
- Avaliação só existe para pedido `DELIVERED` e só a visível entra na média.
- A semente de demonstração não roda em produção.
