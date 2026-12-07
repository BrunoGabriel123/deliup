# ADR 0007 — Frontend em duas aplicações

## Contexto

O Deliup separa a vitrine pública da operação autenticada. O pacote `@deliup/contracts` já descreve o JSON público da API em `/api/v1`. O browser não guarda token.

## Decisão

- `customer-web` (porta 3000) cobre descoberta, compra e conta. Páginas de loja são indexáveis.
- `operations-web` (porta 3001) cobre gestor, operador, entregador e admin. A aplicação inteira envia `noindex`.
- O entregador usa essa mesma aplicação no navegador do celular, em `/entregador`. A V1 não cria aplicativo nativo. Ver [ADR 0008](0008-canais-v1.md).
- Cada app fala com a API por um BFF na mesma origem. O access token fica em cookie `HttpOnly`. O refresh fica restrito a `/api/auth`.
- O WebSocket usa um ticket curto pedido ao BFF e conecta no gateway. Evento só invalida a query REST.
- Carrinho de visitante fica no `localStorage`, sem endereço e sem pagamento. O total exibido no checkout é o do `POST /checkout/quote`.
- Tema claro/escuro persiste no cookie `deliup_theme`.
- Planos e suporte não mostram dados fictícios. A cobrança e os chamados continuam fora do MVP.

## Consequências

As rotas de gestão só aparecem se a permissão existir em `GET /api/v1/me`. A API continua autorizando a mutação. Permissões do domínio (`analytics.read`, `restaurant.settings`, `deliveries.self`) e o sinal `isPlatformAdmin` são a fonte usada na navegação.
