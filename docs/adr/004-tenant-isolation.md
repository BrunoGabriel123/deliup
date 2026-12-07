# ADR 004 — Isolamento por tenant

Cada restaurante do MVP tem o próprio tenant. Consultas de operação filtram pelo tenant da membership. Recurso de outro tenant responde 404. O administrador da plataforma é a única leitura entre tenants, e ela fica atrás de `isPlatformAdmin`.
