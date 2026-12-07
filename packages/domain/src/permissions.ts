import type { MembershipRole, Permission } from '@deliup/contracts';
import type { OrderActor } from './order-state';

const MERCHANT: Permission[] = [
  'orders.read',
  'orders.confirm',
  'orders.reject',
  'orders.prepare',
  'orders.ready',
  'orders.cancel',
  'orders.cancel_early',
  'catalog.write',
  'restaurant.settings',
  'team.manage',
  'coupons.write',
  'analytics.read',
  'deliveries.assign',
];

const ROLE_PERMISSIONS: Record<MembershipRole, Permission[]> = {
  OWNER: MERCHANT,
  MANAGER: MERCHANT,
  OPERATOR: [
    'orders.read',
    'orders.confirm',
    'orders.reject',
    'orders.prepare',
    'orders.ready',
    'orders.cancel_early',
  ],
  COURIER: ['deliveries.self'],
};

export function permissionsForRole(role: MembershipRole): Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function roleHasPermission(role: MembershipRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function roleHasAll(role: MembershipRole, permissions: Permission[]): boolean {
  return permissions.every((permission) => roleHasPermission(role, permission));
}

export function actorForMembership(role: MembershipRole): OrderActor {
  if (role === 'OWNER' || role === 'MANAGER') {
    return 'manager';
  }
  if (role === 'OPERATOR') {
    return 'operator';
  }
  return 'courier';
}
