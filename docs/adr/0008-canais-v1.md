# ADR 0008 — V1 somente web

## Contexto

As quatro experiências do Deliup já existem na web: cliente em `customer-web`, restaurante, entregador e administrador SaaS em `operations-web`. O backend é o monólito NestJS em `apps/api`, com o worker em `apps/worker`. A área do entregador fica em `/entregador`, com coluna estreita e navegação inferior, para uso no navegador do celular.

Os planos anteriores citavam push, PWA instalável e um aplicativo Expo como evolução. Nenhum desses clientes nativos foi implementado.

## Decisão

A V1 é uma plataforma web responsiva.

- Frontend: Next.js, nas aplicações que já existem.
- Backend: NestJS, na API e no worker que já existem.
- O entregador usa o navegador do celular. Não há terceiro deploy e não há binário.
- React Native, Expo e aplicativos Android ou iOS ficam fora desta fase.
- Um aplicativo nativo permanece possibilidade futura e, se for feito, consome a mesma API `/api/v1`. Essa possibilidade não abre trabalho de cliente móvel agora.
- A sessão da V1 continua a da web: access token em cookie `HttpOnly` via BFF. Um refresh no corpo, útil só para um cliente que não usa cookie, espera esse cliente existir.

## Consequências

Nenhuma rota, tela ou módulo web sai do repositório por causa desta decisão. O trabalho imediato é fechar o pedido no navegador, do checkout até a entrega, nas superfícies que já existem. Mapa, GPS, push nativo e publicação em loja de aplicativos continuam fora do MVP.
