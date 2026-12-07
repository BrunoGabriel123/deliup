import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { v7 as uuidv7 } from 'uuid';

export { uuidv7 };

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hmacSha256(secret: string, value: string): string {
  return createHmac('sha256', secret).update(value).digest('hex');
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.keys(record)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortValue(record[key]);
        return acc;
      }, {});
  }
  return value;
}

export function encodeCursor(payload: { createdAt: string; id: string }): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter((part): part is string => Boolean(part)).join(' ');
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatCents(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}

export function centsFromInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 100;
  }
  if (!/^\d{1,3}(\.\d{3})*,\d{1,2}$|^\d+,\d{1,2}$/.test(trimmed)) {
    return null;
  }
  const normalized = trimmed.replace(/\./g, '').replace(',', '.');
  const amount = Number(normalized);
  if (!Number.isFinite(amount)) {
    return null;
  }
  return Math.round(amount * 100);
}

export function maskCep(value: string): string {
  const digits = digitsOnly(value).slice(0, 8);
  if (digits.length <= 5) {
    return digits;
  }
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function maskPhone(value: string): string {
  const digits = digitsOnly(value).slice(0, 11);
  if (digits.length < 10) {
    return digits;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function lineTotalCents(
  unitPriceCents: number,
  modifiers: Array<{ priceDeltaCents: number }>,
  quantity: number,
): number {
  const extras = modifiers.reduce((sum, modifier) => sum + modifier.priceDeltaCents, 0);
  return (unitPriceCents + extras) * quantity;
}

export function canAddToCart(currentRestaurantId: string | null, nextRestaurantId: string): 'ok' | 'replace' {
  if (!currentRestaurantId || currentRestaurantId === nextRestaurantId) {
    return 'ok';
  }
  return 'replace';
}

export function validateModifierSelection(
  groups: Array<{ id: string; name: string; min: number; max: number }>,
  selected: Record<string, string[]>,
): { ok: true } | { ok: false; groupId: string; message: string } {
  for (const group of groups) {
    const count = selected[group.id]?.length ?? 0;
    if (count < group.min) {
      return {
        ok: false,
        groupId: group.id,
        message: `Escolha pelo menos ${group.min} ${group.min === 1 ? 'opção' : 'opções'} em ${group.name}.`,
      };
    }
    if (count > group.max) {
      return { ok: false, groupId: group.id, message: `Escolha no máximo ${group.max} opções em ${group.name}.` };
    }
  }
  return { ok: true };
}

export interface NavItem {
  href: string;
  label: string;
  permission?: string;
}

export function visibleNav(items: NavItem[], permissions: string[]): NavItem[] {
  const granted = new Set(permissions);
  return items.filter((item) => !item.permission || granted.has(item.permission));
}

const PATH_PERMISSIONS: Array<{ prefix: string; permission: string }> = [
  { prefix: '/gestor/visao-geral', permission: 'reports.read' },
  { prefix: '/gestor/relatorios', permission: 'reports.read' },
  { prefix: '/gestor/pedidos', permission: 'orders.read' },
  { prefix: '/gestor/cardapio', permission: 'catalog.write' },
  { prefix: '/gestor/produtos', permission: 'catalog.write' },
  { prefix: '/gestor/categorias', permission: 'catalog.write' },
  { prefix: '/gestor/cupons', permission: 'coupons.write' },
  { prefix: '/gestor/horarios', permission: 'schedule.write' },
  { prefix: '/gestor/entregas', permission: 'deliveries.assign' },
  { prefix: '/gestor/equipe', permission: 'team.manage' },
  { prefix: '/gestor/configuracoes', permission: 'settings.write' },
  { prefix: '/entregador', permission: 'deliveries.update' },
  { prefix: '/admin', permission: 'platform.read' },
];

function hasAny(granted: Set<string>, permissions: string[]): boolean {
  return permissions.some((permission) => granted.has(permission));
}

export function canAccessPath(pathname: string, permissions: string[], isPlatformAdmin = false): boolean {
  const granted = new Set(permissions);
  if (pathname.startsWith('/admin')) {
    return isPlatformAdmin || hasAny(granted, ['platform.read', 'restaurants.moderate', 'users.moderate', 'audit.read']);
  }
  if (pathname.startsWith('/entregador')) {
    return hasAny(granted, ['deliveries.self', 'deliveries.update', 'deliveries.offer']);
  }
  const match = PATH_PERMISSIONS.find((rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`));
  if (!match) {
    return true;
  }
  if (match.permission === 'reports.read') return hasAny(granted, ['reports.read', 'analytics.read']);
  if (match.permission === 'schedule.write' || match.permission === 'settings.write') {
    return hasAny(granted, ['schedule.write', 'settings.write', 'restaurant.settings']);
  }
  return granted.has(match.permission);
}

export function homeForPermissions(permissions: string[], isPlatformAdmin = false): string {
  return availableAreas(permissions, isPlatformAdmin)[0]?.href ?? '/acesso-negado';
}

export interface AppArea {
  id: 'ops' | 'courier' | 'admin';
  href: string;
  label: string;
}

export function availableAreas(permissions: string[], isPlatformAdmin = false): AppArea[] {
  const granted = new Set(permissions);
  const areas: AppArea[] = [];
  if (
    hasAny(granted, [
      'orders.read',
      'orders.confirm',
      'catalog.write',
      'reports.read',
      'analytics.read',
      'team.manage',
      'restaurant.settings',
      'coupons.write',
      'deliveries.assign',
    ])
  ) {
    areas.push({
      id: 'ops',
      href: hasAny(granted, ['reports.read', 'analytics.read']) ? '/gestor/visao-geral' : '/gestor/pedidos',
      label: 'Operação',
    });
  }
  if (hasAny(granted, ['deliveries.self', 'deliveries.update', 'deliveries.offer'])) {
    areas.push({ id: 'courier', href: '/entregador', label: 'Entregas' });
  }
  if (isPlatformAdmin || hasAny(granted, ['platform.read', 'restaurants.moderate', 'users.moderate', 'audit.read'])) {
    areas.push({ id: 'admin', href: '/admin', label: 'Plataforma' });
  }
  return areas;
}

export function safeReturnTo(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\') || value.includes('://')) {
    return fallback;
  }
  return value;
}

const MESSAGES: Record<string, string> = {
  COUPON_INVALID: 'Este cupom não pode ser usado.',
  COUPON_INACTIVE: 'Este cupom não pode ser usado.',
  COUPON_EXHAUSTED: 'Este cupom não pode ser usado.',
  COUPON_MIN_SUBTOTAL: 'O pedido ainda não atinge o mínimo do cupom.',
  CART_RESTAURANT_CONFLICT: 'O carrinho já tem itens de outro restaurante.',
  DELIVERY_UNAVAILABLE: 'Este endereço está fora da área de entrega.',
  ORDER_INVALID_TRANSITION: 'Esta mudança de status não é permitida.',
  UNAUTHENTICATED: 'Sua sessão expirou.',
  FORBIDDEN: 'Você não tem acesso a esta operação.',
  UNAVAILABLE: 'Não foi possível falar com a API.',
};

export function userMessage(code: string, fallback = 'Não foi possível concluir a operação.'): string {
  return MESSAGES[code] ?? fallback;
}

export function orderStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    CREATED: 'Criado',
    AWAITING_CONFIRMATION: 'Aguardando confirmação',
    CONFIRMED: 'Confirmado',
    PREPARING: 'Em preparo',
    READY: 'Pronto',
    OUT_FOR_DELIVERY: 'Saiu para entrega',
    DELIVERED: 'Entregue',
    REJECTED: 'Recusado',
    CANCELLED: 'Cancelado',
    DELIVERY_FAILED: 'Falha na entrega',
  };
  return labels[status] ?? status;
}

export type BoardColumnId = 'new' | 'confirmed' | 'preparing' | 'ready' | 'delivery' | 'done';
export type OrderStatus =
  | 'CREATED'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'DELIVERY_FAILED';

export function boardColumnForStatus(status: string): BoardColumnId {
  if (status === 'CREATED' || status === 'AWAITING_CONFIRMATION') return 'new';
  if (status === 'CONFIRMED') return 'confirmed';
  if (status === 'PREPARING') return 'preparing';
  if (status === 'READY') return 'ready';
  if (status === 'OUT_FOR_DELIVERY') return 'delivery';
  return 'done';
}

export function merchantOrderActions(status: string): Array<'accept' | 'reject' | 'start' | 'ready'> {
  if (status === 'AWAITING_CONFIRMATION') return ['accept', 'reject'];
  if (status === 'CONFIRMED') return ['start', 'reject'];
  if (status === 'PREPARING') return ['ready'];
  return [];
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(value));
}

export function rangeEndingToday(days: number, today = new Date()): { from: string; to: string } {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end);
  start.setDate(end.getDate() - (days - 1));
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return { from: iso(start), to: iso(end) };
}

export function decodeCursor(cursor: string): { createdAt: string; id: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      createdAt?: string;
      id?: string;
    };
    if (!parsed.createdAt || !parsed.id) {
      return null;
    }
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    return null;
  }
}
