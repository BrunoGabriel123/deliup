# Arquitetura

A V1 é web. `apps/customer-web` é a vitrine do cliente. `apps/operations-web` reúne restaurante, entregador e administrador. O entregador entra por `/entregador` no navegador do celular. Não há aplicativo React Native, Expo, Android ou iOS nesta fase; isso permanece possibilidade futura e usaria a mesma API. Ver [roadmap](product/roadmap.md) e [ADR 0008](adr/0008-canais-v1.md).

O backend é um monólito modular. `apps/api` atende HTTP, WebSocket e a publicação opcional da outbox. `apps/worker` consome a mesma fila quando roda como processo separado. Não há dependência da API para o worker no sentido inverso: o worker importa `@deliup/api/jobs`.

Regras puras ficam em `@deliup/domain`: dinheiro, preço, cupom, modificadores, horário, zona de CEP, máquina de estados e permissões. O domínio não importa Nest nem Prisma.

`@deliup/database` é o único lugar que fala com o PostgreSQL. O client é Prisma 7 com o adapter `pg`. `@deliup/contracts` descreve os eventos e os schemas que os aplicativos Next já validam. `@deliup/config` lê o ambiente com Zod.

Um restaurante pertence a um tenant, e no MVP `Restaurant.tenantId` é único. Pedido, pagamento, auditoria e outbox nascem na mesma transação. O worker marca a mensagem como publicada com `updateMany` condicional e enfileira um job cujo id é o id da mensagem.

Dinheiro é inteiro em centavos. Divisão usa half-up. A comissão da plataforma (`platformFeeCents`) é informativa e não entra no total do cliente.
