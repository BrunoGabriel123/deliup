# Permissões

Papéis de membership: `OWNER`, `MANAGER`, `OPERATOR`, `COURIER`. `User.isPlatformAdmin` é independente da loja.

Dono e gerente operam pedidos, cardápio, ajustes, equipe, cupons, analytics e atribuição de entrega. O operador confirma, recusa, prepara, marca pronto e cancela cedo. O entregador só vê as próprias entregas.

A resposta de `GET /api/v1/me` acrescenta aliases usados pela navegação: `orders.transition`, `reports.read`, `schedule.write`, `settings.write`, `deliveries.update`, `deliveries.offer`. O administrador da plataforma recebe `platform.read`, `restaurants.moderate`, `users.moderate` e `audit.read`.

Rotas de loja aceitam `X-Restaurant-Id`. Sem o header, a API usa a única membership ativa. Membership de outra loja responde 404, não 403, para não revelar o recurso. Acesso administrativo usa o guard `AdminOnly`.
