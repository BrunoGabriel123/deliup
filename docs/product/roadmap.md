# Roadmap da V1

A V1 do Deliup é uma plataforma web responsiva. O frontend é Next.js. O backend é NestJS. Não há aplicativo nativo nesta fase.

A decisão está em [ADR 0008](../adr/0008-canais-v1.md).

## Experiências que permanecem

| Experiência | Onde | Quem usa |
| --- | --- | --- |
| Cliente | `apps/customer-web` (porta 3000) | Browser, inclusive no celular |
| Restaurante | `apps/operations-web` em `/gestor` | Gestor e operador |
| Entregador | `apps/operations-web` em `/entregador` | Navegador do celular |
| Administrador SaaS | `apps/operations-web` em `/admin` | Plataforma |

O entregador não ganha um terceiro aplicativo. A casca em `/entregador` já é uma coluna de no máximo 480px, com navegação inferior e alvos de toque grandes. É essa interface que ele usa no telefone.

## Arquitetura que permanece

- `apps/customer-web` e `apps/operations-web` falam com a API pelo BFF da própria origem. O browser não guarda token.
- `apps/api` é o monólito modular. `apps/worker` publica a outbox.
- PostgreSQL, Redis, Socket.IO e pagamento simulado continuam como estão.
- Dinheiro em centavos, checkout idempotente, tenant no servidor e snapshot do pedido não mudam.

Nada disso é substituído por React Native, Expo ou um projeto Android/iOS.

## Prioridade: o pedido, do checkout à entrega

As telas e os contratos desse fluxo já existem. O que a V1 precisa concluir é a jornada inteira, no navegador, com o estado vindo da API.

1. O cliente monta o carrinho de uma loja, recebe o quote e confirma o checkout com `Idempotency-Key`. O total exibido é o do servidor. Pagamento recusado não cria pedido.
2. O restaurante vê o pedido pago na fila, confirma, prepara e marca pronto.
3. Na entrega, o gestor atribui um entregador. Na retirada, o pedido sai de pronto para entregue sem passar por rota.
4. O entregador, no navegador do celular, aceita ou recusa, confirma a coleta, conclui a entrega ou registra a falha. Sem mapa e sem GPS.
5. O cliente acompanha cada transição até `DELIVERED`, por WebSocket e, se a conexão cair, por uma nova leitura REST.

Fora desse caminho, planos, suporte, cobrança real, mapa e aplicativo nativo não competem com o fechamento do pedido.

## Fora desta fase

- React Native, Expo e qualquer aplicativo Android ou iOS.
- Push nativo e PWA instalável.
- GPS, mapa e despacho automático.
- Provedor de pagamento real.

Um aplicativo nativo pode entrar numa versão futura, reutilizando `/api/v1` e as mesmas regras de pedido. Até lá, o entregador continua no browser.

## Pronto quando

- Um pedido de entrega percorre cliente, restaurante e entregador e termina `DELIVERED` sem recarregar o acompanhamento à força.
- A retirada termina `DELIVERED` sem estado de rota.
- O mesmo fluxo do entregador funciona na largura de um celular, em `/entregador`.
- Repetir a confirmação não duplica o pedido.
- Troca de identificador de outro tenant não lê nem grava.
- Nenhuma dessas provas depende de um binário móvel.
