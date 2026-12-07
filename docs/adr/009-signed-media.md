# ADR 009 — Mídia local com URL assinada

O upload valida a assinatura JPEG, PNG ou WebP e grava no disco. A URL leva expiração e HMAC. A comparação da assinatura é em tempo constante. S3 permanece como contrato de ambiente, sem cliente ativo neste MVP.
