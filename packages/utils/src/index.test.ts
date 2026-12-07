import { describe, expect, it } from 'vitest';
import { availableAreas, merchantOrderActions, userMessage } from './index';

describe('apresentação', () => {
  it('explica cupom inválido', () => {
    expect(userMessage('COUPON_INVALID')).toContain('cupom');
  });

  it('oferece iniciar ou recusar um pedido confirmado e nenhuma ação quando está pronto', () => {
    expect(merchantOrderActions('CONFIRMED')).toEqual(['start', 'reject']);
    expect(merchantOrderActions('READY')).toEqual([]);
  });

  it('lista entregas antes da plataforma', () => {
    expect(availableAreas(['deliveries.self', 'platform.read']).map((area) => area.id)).toEqual(['courier', 'admin']);
  });
});
