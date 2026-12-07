import { fail } from './errors';

export interface DeliveryZoneRule {
  id: string;
  name: string;
  cepStart: number;
  cepEnd: number;
  feeCents: number;
  etaMinutes: number;
  active: boolean;
}

export function normalizePostalCode(input: string): number {
  const digits = input.replace(/\D/g, '');
  if (!/^\d{8}$/.test(digits)) {
    fail('POSTAL_CODE_INVALID', 'Postal code must contain 8 digits');
  }
  return Number(digits);
}

export function matchDeliveryZone(
  postalCode: string,
  zones: DeliveryZoneRule[],
): DeliveryZoneRule {
  const cep = normalizePostalCode(postalCode);
  const matches = zones.filter((zone) => zone.active && cep >= zone.cepStart && cep <= zone.cepEnd);
  if (matches.length === 0) {
    fail('DELIVERY_UNAVAILABLE', 'This address is outside the delivery area');
  }
  matches.sort((a, b) => a.cepEnd - a.cepStart - (b.cepEnd - b.cepStart));
  const zone = matches[0];
  if (!zone) {
    fail('DELIVERY_UNAVAILABLE', 'This address is outside the delivery area');
  }
  return zone;
}
