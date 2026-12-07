# ADR 007 — Outbox transacional

O evento entra na mesma transação do agregado. Um update condicional marca a publicação antes do job, e o id do job é o id da mensagem. Notificação e socket nascem do consumo, não do request HTTP.
