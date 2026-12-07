# ADR 006 — Pagamento simulado

Não há provedor real. O cliente escolhe o cenário, nunca o valor. Recusa não cria pedido. Pendência cria o pedido fora da fila e expira por timeout. Webhook assinado existe desligado por padrão.
