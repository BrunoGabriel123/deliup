# ADR 002 — Prisma 7.10

O client é gerado com `prisma-client`, `moduleFormat = cjs` e o adapter `@prisma/adapter-pg`. A URL fica em `prisma.config.ts`, não no bloco datasource. A linha 8 do Prisma, ainda em release candidate na tag `latest`, não gera este schema. As versões ficam fixadas em 7.10.1.
