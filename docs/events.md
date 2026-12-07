# Eventos

A outbox grava, na mesma transação do pedido, um envelope `{ eventId, type, occurredAt, tenantId, version, data }`. O worker publica em BullMQ com `jobId` igual ao id da mensagem e emite `order.event` nas salas `order:{id}`, `restaurant:{id}` e `user:{id}`.

O cliente do gestor pede a sala `merchant:current`. O gateway não cria uma sala global: ele coloca o socket nas salas dos restaurantes da membership ativa.

Tipos emitidos: `order.created`, `order.confirmed`, `order.rejected`, `order.preparing`, `order.ready`, `order.out_for_delivery`, `order.delivered`, `order.cancelled`, `order.delivery_failed`, `delivery.assigned`, `payment.approved`, `payment.declined`, `payment.pending`.

Notificação in-app é única por usuário, evento e canal. O ticket de tempo real dura cinco minutos e não serve como access token das rotas HTTP.
