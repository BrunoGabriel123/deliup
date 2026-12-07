# Testes

- `pnpm --filter @deliup/domain test` cobre preço, cupom, estado do pedido, zona e permissão.
- `pnpm --filter @deliup/api test:integration` sobe a API com Postgres e Redis reais e verifica saúde e validação.
- `pnpm --filter @deliup/api test:e2e` cobre quote, idempotência, recusa sem pedido, isolamento entre lojas, transição ilegal e carrinho de dois restaurantes.

Jest precisa de `NODE_OPTIONS=--experimental-vm-modules` porque o Nest 12 é ESM. Os scripts do pacote já definem isso.

Variáveis locais: `DATABASE_URL` apontando para `deliup_test` e `REDIS_URL`. No CI, os serviços são Postgres 17 e Redis 7.4. Sem Docker, um Postgres em espaço de usuário na porta 5433 e um Redis compilado também servem. Não commitar esses diretórios.

O diff de migração ignora apenas o check `coupon_shape`, que existe no SQL e não no schema do Prisma.
