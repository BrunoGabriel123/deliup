# ADR 005 — Checkout idempotente

`Idempotency-Key` mais usuário, método e caminho formam a chave. A resposta fica gravada. Repetir a mesma requisição devolve o mesmo status e corpo. Outro corpo com a mesma chave conflita. A corrida usa a restrição única e trata `P2002` como replay.
