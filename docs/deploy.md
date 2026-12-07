# Deploy

Este repositório não publica a aplicação. O caminho previsto é:

1. Build das imagens `infra/docker/Dockerfile.api` e `infra/docker/Dockerfile.worker`.
2. Postgres 17 e Redis 7.4 gerenciados, com backup do banco e volume do Redis apenas para a fila.
3. `pnpm db:deploy` antes de trocar o tráfego. A migração é aditiva neste MVP.
4. Dois processos: API na porta 4000 e worker. `EMBED_WORKER` fica desligado em produção para não publicar a outbox duas vezes.
5. Segredos reais em `JWT_ACCESS_SECRET`, `COOKIE_SECRET` e `WEBHOOK_SECRET`. `SWAGGER_ENABLED=false`. `PAYMENTS_MODE=simulated` até existir um provedor.
6. `STORAGE_DRIVER=local` exige disco persistente em `STORAGE_LOCAL_DIR`. A interface S3 já está prevista no ambiente, sem implementação de upload remoto neste MVP.
7. CORS restrito aos domínios das duas aplicações web (`customer-web` e `operations-web`). Cookies de refresh em `Path=/api/v1/auth`, `HttpOnly` e `Secure` atrás de HTTPS. Não há cliente nativo para liberar nesta fase.

O Compose de aplicação em `infra/docker/compose.app.yml` junta API, worker, Postgres e Redis para um ensaio local. Não é um manifesto de produção.
