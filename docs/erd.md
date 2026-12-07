# Modelo de dados

PostgreSQL 17. Identificadores são UUID v7. Exclusão lógica existe em categoria, produto, endereço e cupom. Pedido, pagamento e auditoria não são apagados. O apagamento de conta anonimiza o usuário.

Núcleos:

- Identidade: `User`, `Session`, `AuthToken`, `Tenant`, `Membership`, `Invitation`.
- Loja: `Restaurant` (1:1 com `Tenant`), `RestaurantSchedule`, `RestaurantSpecialDay`, `DeliveryZone`, `PlatformPlan`.
- Cardápio: `Category`, `Product`, `ModifierGroup`, `ModifierOption`, `FileAsset`.
- Compra: `Address`, `Favorite`, `Cart`, `CartItem`, `Coupon`, `CouponRedemption`.
- Pedido: `Order`, `OrderItem`, `OrderStatusHistory`, `Payment`, `CheckoutAttempt`, `IdempotencyRecord`.
- Operação: `OutboxMessage`, `Delivery`, `CourierProfile`, `Review`, `Notification`, `AuditLog`.

Índices parciais: um endereço primário ativo por usuário, nome de categoria ativo por loja, código de cupom ativo por loja. `Coupon` também tem o check `coupon_shape`, que o Prisma não representa no schema.

Zonas de entrega guardam CEP como inteiro de oito dígitos, sem geocodificador externo.
