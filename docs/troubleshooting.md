# Problemas comuns

- `Invalid environment`: segredo JWT com menos de 32 caracteres ou `DATABASE_URL` ausente.
- API sobe e o Next não encontra: o Next usa `API_URL=http://localhost:4000` e acrescenta `/api/v1`. Não inclua o prefixo na variável.
- Checkout 422 `EMAIL_UNVERIFIED`: confirme o token enviado pelo Mailpit ou pelo driver `capture`.
- Checkout 402: o cenário simulado foi `DECLINED`. Não existe pedido para esse caso.
- 404 numa rota de loja: a membership não pertence àquele restaurante, ou o header `X-Restaurant-Id` aponta para outra loja.
- 409 `CART_RESTAURANT_CONFLICT`: o carrinho já tem outra loja. Envie `replaceCart: true` ou limpe o carrinho.
- 409 `ORDER_INVALID_TRANSITION`: a transição não existe para aquele ator. Retirada não sai para entrega. Recusa tardia deve ir para cancelamento, e a API faz esse mapeamento na rota do gestor.
- Prisma `P1012` ou generate falho: mantenha `prisma` e `@prisma/client` em 7.10.1. A tag `latest` pode ser a linha 8, que quebra este schema.
- Redis local sem `liblzf.so.1`: use o serviço do Compose ou compile o Redis com `MALLOC=libc`, que embute o LZF.
