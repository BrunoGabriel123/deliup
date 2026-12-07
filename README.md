# Deliup

Plataforma web responsiva de delivery. O frontend é Next.js (`apps/customer-web` e `apps/operations-web`). O backend é um monólito modular NestJS, com worker BullMQ e PostgreSQL.

A V1 não inclui aplicativo nativo. Cliente, restaurante, entregador e administrador SaaS usam o browser. O entregador opera pelo navegador do celular, em `/entregador`. React Native, Expo e apps Android ou iOS ficam como possibilidade futura. O recorte está no [roadmap](docs/product/roadmap.md).

A API escuta em `http://localhost:4000`. O prefixo é `/api/v1`. Os aplicativos Next usam `API_URL=http://localhost:4000` e acrescentam o prefixo sozinhos.

## Subir localmente

1. `cp .env.example .env`
2. `pnpm infra:up` sobe Postgres 17, Redis 7.4 e Mailpit. A interface do Mailpit fica em `http://localhost:8025`.
3. `pnpm db:deploy && pnpm db:seed`
4. `pnpm dev` sobe a API e o worker. O worker publica a outbox. A API também pode publicar sozinha com `EMBED_WORKER=true`.

A semente recusa `NODE_ENV=production`. A senha fictícia de todos os usuários de demonstração é `Deliup-demo-2026`.

| E-mail | Papel |
| --- | --- |
| admin@deliup.test | administrador da plataforma |
| cliente@deliup.test | cliente |
| maria@padaria.test | dona da Padaria do Bairro |
| operador@padaria.test | operador da padaria |
| entregador@padaria.test | entregador da padaria |
| joao@pizzaria.test | dono da Pizzaria da Esquina |

Swagger, quando habilitado, fica em `http://localhost:4000/docs`. Saúde: `GET /health/live` e `GET /health/ready`.

## O que o servidor decide

Preços, taxa de entrega, desconto, mínimo e totais são recalculados no servidor. O cliente escolhe apenas o cenário do pagamento simulado (`APPROVED`, `DECLINED` ou `PENDING`). Um pagamento recusado não cria pedido. Checkout exige `Idempotency-Key`. E-mail precisa estar confirmado.

Documentação: [roadmap](docs/product/roadmap.md), [arquitetura](docs/architecture.md), [regras](docs/business-rules.md), [eventos](docs/events.md), [permissões](docs/permissions.md), [testes](docs/testing.md), [deploy](docs/deploy.md).
