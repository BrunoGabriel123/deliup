# ADR 010 — Um restaurante por tenant

`Restaurant.tenantId` é único. Isso simplifica membership, fila e analytics. Abrir outra loja cria outro tenant. O modelo não impede, no futuro, remover a unicidade quando o produto passar a agrupar várias lojas.