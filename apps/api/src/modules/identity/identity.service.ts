import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AppEnv } from '@deliup/config';
import type { MembershipRole } from '@deliup/contracts';
import { Prisma } from '@deliup/database';
import { DomainError, permissionsForRole, roleHasPermission } from '@deliup/domain';
import { randomToken, sha256, uuidv7 } from '@deliup/utils';
import * as argon2 from 'argon2';
import type { Request, Response } from 'express';
import { ENV } from '../../env.token';
import { MailerService } from '../../infrastructure/mailer.service';
import { PrismaService } from '../../infrastructure/prisma.service';

const REFRESH_COOKIE = 'deliup_refresh';

@Injectable()
export class IdentityService {
  private dummyHash = '';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mailer: MailerService,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await argon2.hash('not-a-real-password');
  }

  async register(input: { name: string; email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.db.user.findUnique({ where: { email } });
    if (existing) {
      throw new DomainError('EMAIL_TAKEN', 'Já existe uma conta com este e-mail.');
    }
    const user = await this.prisma.db.user.create({
      data: {
        id: uuidv7(),
        name: input.name.trim(),
        email,
        passwordHash: await argon2.hash(input.password),
        status: 'PENDING_VERIFICATION',
      },
    });
    await this.issueAuthToken(user.id, user.email, 'VERIFY_EMAIL', 60 * 60 * 24);
    await this.attachInvitations(user.id, user.email);
    return { id: user.id, authenticated: false };
  }

  async login(input: { email: string; password: string }, req: Request, res: Response) {
    const email = input.email.trim().toLowerCase();
    const user = await this.prisma.db.user.findUnique({ where: { email } });
    const hash = user?.passwordHash ?? this.dummyHash;
    const matches = await argon2.verify(hash, input.password).catch(() => false);
    if (!user || !matches || user.status === 'DELETED') {
      if (user && user.status !== 'DELETED') {
        const failed = user.failedLoginCount + 1;
        await this.prisma.db.user.update({
          where: { id: user.id },
          data: {
            failedLoginCount: failed,
            lockedUntil: failed >= 10 ? new Date(Date.now() + 15 * 60 * 1000) : user.lockedUntil,
          },
        });
      }
      await this.audit(null, null, 'auth.login_failed', 'User', user?.id ?? 'unknown', { email }, req.ip);
      throw new DomainError('INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
    }
    if (user.status === 'SUSPENDED') {
      throw new DomainError('FORBIDDEN', 'Conta suspensa.');
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new DomainError('ACCOUNT_LOCKED', 'Conta temporariamente bloqueada.');
    }
    await this.prisma.db.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
    const tokens = await this.openSession(user.id, req, res);
    await this.audit(user.id, null, 'auth.login', 'User', user.id, {}, req.ip);
    return tokens;
  }

  async refresh(req: Request, res: Response, bodyToken?: string) {
    const presented = bodyToken || (req.cookies?.[REFRESH_COOKIE] as string | undefined);
    if (!presented) {
      throw new DomainError('UNAUTHENTICATED', 'Sessão ausente.');
    }
    const hash = sha256(presented);
    const session = await this.prisma.db.session.findUnique({ where: { refreshTokenHash: hash } });
    if (!session) {
      throw new DomainError('UNAUTHENTICATED', 'Sessão inválida.');
    }
    if (session.revokedAt) {
      await this.prisma.db.session.updateMany({
        where: { familyId: session.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new DomainError('UNAUTHENTICATED', 'Sessão revogada.');
    }
    if (session.expiresAt < new Date() || session.absoluteExpiresAt < new Date()) {
      throw new DomainError('UNAUTHENTICATED', 'Sessão expirada.');
    }
    const next = await this.persistSession(session.userId, session.familyId, session.absoluteExpiresAt, req);
    await this.prisma.db.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date(), replacedBySessionId: next.id },
    });
    return this.tokensFor(session.userId, next.id, next.refreshToken, res);
  }

  async logout(userId: string, sessionId: string, res: Response) {
    await this.prisma.db.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    this.clearCookie(res);
  }

  async logoutAll(userId: string, res: Response) {
    await this.prisma.db.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    this.clearCookie(res);
  }

  async listSessions(userId: string) {
    const sessions = await this.prisma.db.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: sessions.map((session) => ({
        id: session.id,
        userAgent: session.userAgent,
        ip: session.ip,
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      })),
    };
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.db.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async forgotPassword(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = await this.prisma.db.user.findUnique({ where: { email } });
    if (user && user.status !== 'DELETED' && user.status !== 'SUSPENDED') {
      await this.issueAuthToken(user.id, user.email, 'RESET_PASSWORD', 60 * 60);
    }
  }

  async resetPassword(token: string, password: string) {
    const userId = await this.consumeToken(token, 'RESET_PASSWORD');
    await this.prisma.db.user.update({
      where: { id: userId },
      data: { passwordHash: await argon2.hash(password), failedLoginCount: 0, lockedUntil: null },
    });
    await this.prisma.db.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async verifyEmail(token: string) {
    const userId = await this.consumeToken(token, 'VERIFY_EMAIL');
    await this.prisma.db.user.update({
      where: { id: userId },
      data: { status: 'ACTIVE', emailVerifiedAt: new Date() },
    });
  }

  async resendVerification(userId: string) {
    const user = await this.requireUser(userId);
    if (user.emailVerifiedAt) {
      return;
    }
    await this.issueAuthToken(user.id, user.email, 'VERIFY_EMAIL', 60 * 60 * 24);
  }

  async changePassword(userId: string, sessionId: string, currentPassword: string, password: string) {
    const user = await this.requireUser(userId);
    const matches = await argon2.verify(user.passwordHash, currentPassword);
    if (!matches) {
      throw new DomainError('INVALID_CREDENTIALS', 'Senha atual inválida.');
    }
    await this.prisma.db.user.update({
      where: { id: userId },
      data: { passwordHash: await argon2.hash(password) },
    });
    await this.prisma.db.session.updateMany({
      where: { userId, revokedAt: null, id: { not: sessionId } },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string) {
    const user = await this.requireUser(userId);
    const memberships = await this.prisma.db.membership.findMany({
      where: { userId },
      include: { tenant: { include: { restaurant: true } } },
    });
    const permissions = new Set<string>();
    if (user.isPlatformAdmin) {
      for (const permission of ['platform.read', 'restaurants.moderate', 'users.moderate', 'audit.read']) {
        permissions.add(permission);
      }
    }
    const visible = memberships.filter((membership) => membership.tenant.restaurant);
    for (const membership of visible.filter((item) => item.status === 'ACTIVE')) {
      for (const permission of permissionsForRole(membership.role)) {
        permissions.add(permission);
      }
      if (roleHasPermission(membership.role, 'orders.confirm')) permissions.add('orders.transition');
      if (roleHasPermission(membership.role, 'analytics.read')) permissions.add('reports.read');
      if (roleHasPermission(membership.role, 'restaurant.settings')) {
        permissions.add('schedule.write');
        permissions.add('settings.write');
      }
      if (roleHasPermission(membership.role, 'deliveries.self')) {
        permissions.add('deliveries.update');
        permissions.add('deliveries.offer');
      }
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      emailVerified: Boolean(user.emailVerifiedAt),
      isPlatformAdmin: user.isPlatformAdmin,
      permissions: [...permissions],
      memberships: visible.map((membership) => ({
        restaurantId: membership.tenant.restaurant!.id,
        restaurantName: membership.tenant.restaurant!.name,
        role: membership.role,
        permissions: permissionsForRole(membership.role),
      })),
    };
  }

  async updateMe(userId: string, input: { name?: string; phone?: string }) {
    await this.prisma.db.user.update({
      where: { id: userId },
      data: {
        name: input.name?.trim(),
        phone: input.phone === '' ? null : input.phone,
      },
    });
    return this.me(userId);
  }

  async exportMe(userId: string) {
    const user = await this.requireUser(userId);
    const [addresses, orders] = await Promise.all([
      this.prisma.db.address.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.db.order.findMany({
        where: { customerId: userId },
        select: { id: true, fulfillmentStatus: true, totalCents: true, createdAt: true, restaurantId: true },
      }),
    ]);
    return {
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, status: user.status },
      addresses,
      orders,
    };
  }

  async eraseMe(userId: string) {
    const user = await this.requireUser(userId);
    await this.prisma.db.$transaction(async (tx) => {
      await tx.session.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
      await tx.address.updateMany({ where: { userId }, data: { deletedAt: new Date(), street: 'removido', number: '-', neighborhood: '-', city: '-', state: '--', postalCode: '00000000', reference: null } });
      await tx.user.update({
        where: { id: userId },
        data: {
          status: 'DELETED',
          name: 'Usuário removido',
          email: `deleted+${user.id}@anonymized.local`,
          phone: null,
          passwordHash: await argon2.hash(randomToken()),
          deletedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: userId,
          action: 'user.erased',
          entityType: 'User',
          entityId: userId,
          metadata: {},
        },
      });
    });
  }

  async listAddresses(userId: string) {
    const items = await this.prisma.db.address.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map(presentAddress) };
  }

  async createAddress(userId: string, input: AddressInput) {
    const count = await this.prisma.db.address.count({ where: { userId, deletedAt: null } });
    const address = await this.prisma.db.address.create({
      data: { id: uuidv7(), userId, ...normalizeAddress(input), isPrimary: input.isPrimary ?? count === 0 },
    });
    if (address.isPrimary) {
      await this.prisma.db.address.updateMany({
        where: { userId, id: { not: address.id }, deletedAt: null },
        data: { isPrimary: false },
      });
    }
    return presentAddress(address);
  }

  async updateAddress(userId: string, id: string, input: AddressInput) {
    await this.ownAddress(userId, id);
    const address = await this.prisma.db.address.update({
      where: { id },
      data: normalizeAddress(input),
    });
    return presentAddress(address);
  }

  async deleteAddress(userId: string, id: string) {
    await this.ownAddress(userId, id);
    await this.prisma.db.address.update({ where: { id }, data: { deletedAt: new Date(), isPrimary: false } });
  }

  async makePrimary(userId: string, id: string) {
    await this.ownAddress(userId, id);
    await this.prisma.db.$transaction([
      this.prisma.db.address.updateMany({ where: { userId, deletedAt: null }, data: { isPrimary: false } }),
      this.prisma.db.address.update({ where: { id }, data: { isPrimary: true } }),
    ]);
  }

  async inviteMember(actorId: string, restaurantId: string, emailRaw: string, roleRaw: string, ip?: string) {
    const restaurant = await this.restaurantForManager(actorId, restaurantId);
    const role = normalizeRole(roleRaw);
    const email = emailRaw.trim().toLowerCase();
    const user = await this.prisma.db.user.findUnique({ where: { email } });
    if (user) {
      await this.prisma.db.membership.upsert({
        where: { tenantId_userId: { tenantId: restaurant.tenantId, userId: user.id } },
        update: { role, status: 'INVITED' },
        create: { id: uuidv7(), tenantId: restaurant.tenantId, userId: user.id, role, status: 'INVITED' },
      });
    } else {
      await this.prisma.db.invitation.upsert({
        where: { tenantId_email: { tenantId: restaurant.tenantId, email } },
        update: { role, status: 'PENDING', invitedBy: actorId },
        create: { id: uuidv7(), tenantId: restaurant.tenantId, email, role, invitedBy: actorId },
      });
    }
    await this.audit(actorId, restaurant.tenantId, 'membership.invited', 'Restaurant', restaurant.id, { email, role }, ip);
  }

  async listMembers(actorId: string, restaurantId: string) {
    const scope = await this.restaurantForMember(actorId, restaurantId);
    const memberships = await this.prisma.db.membership.findMany({
      where: { tenantId: scope.restaurant.tenantId },
      include: { user: true },
    });
    return {
      items: memberships.map((membership) => ({
        id: membership.id,
        name: membership.user.name,
        email: membership.user.email,
        role: membership.role.toLowerCase(),
        status: membership.status === 'SUSPENDED' ? 'suspended' : membership.status === 'ACTIVE' ? 'active' : 'invited',
      })),
    };
  }

  async updateMemberStatus(actorId: string, restaurantId: string, membershipId: string, status: string) {
    const restaurant = await this.restaurantForManager(actorId, restaurantId);
    const membership = await this.prisma.db.membership.findFirst({
      where: { id: membershipId, tenantId: restaurant.tenantId },
    });
    if (!membership) throw new DomainError('NOT_FOUND', 'Membro não encontrado.');
    await this.prisma.db.membership.update({
      where: { id: membership.id },
      data: { status: status === 'suspended' ? 'SUSPENDED' : 'ACTIVE' },
    });
  }

  async acceptMembership(userId: string, membershipId: string) {
    const membership = await this.prisma.db.membership.findFirst({ where: { id: membershipId, userId } });
    if (!membership) throw new DomainError('NOT_FOUND', 'Convite não encontrado.');
    await this.prisma.db.membership.update({ where: { id: membership.id }, data: { status: 'ACTIVE' } });
  }

  async restaurantForMember(userId: string, restaurantId: string, permission?: Parameters<typeof roleHasPermission>[1]) {
    const restaurant = await this.prisma.db.restaurant.findUnique({ where: { id: restaurantId } });
    if (!restaurant) throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    const membership = await this.prisma.db.membership.findUnique({
      where: { tenantId_userId: { tenantId: restaurant.tenantId, userId } },
    });
    if (!membership || membership.status !== 'ACTIVE') {
      throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    }
    if (permission && !roleHasPermission(membership.role, permission)) {
      throw new DomainError('FORBIDDEN', 'Permissão insuficiente.');
    }
    return { restaurant, membership };
  }

  async restaurantFromHeader(userId: string, restaurantId: string | undefined, permission?: Parameters<typeof roleHasPermission>[1]) {
    if (restaurantId) {
      return this.restaurantForMember(userId, restaurantId, permission);
    }
    const memberships = await this.prisma.db.membership.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { tenant: { include: { restaurant: true } } },
    });
    const available = memberships.filter((membership) => membership.tenant.restaurant);
    const only = available.length === 1 ? available[0] : undefined;
    if (!only?.tenant.restaurant) {
      throw new DomainError('RESTAURANT_REQUIRED', 'Informe o restaurante ativo.');
    }
    if (permission && !roleHasPermission(only.role, permission)) {
      throw new DomainError('FORBIDDEN', 'Permissão insuficiente.');
    }
    return { restaurant: only.tenant.restaurant, membership: only };
  }

  private async restaurantForManager(userId: string, restaurantId: string) {
    const scope = await this.restaurantForMember(userId, restaurantId, 'team.manage');
    return scope.restaurant;
  }

  private async ownAddress(userId: string, id: string) {
    const address = await this.prisma.db.address.findFirst({ where: { id, userId, deletedAt: null } });
    if (!address) throw new DomainError('NOT_FOUND', 'Endereço não encontrado.');
    return address;
  }

  private async requireUser(id: string) {
    const user = await this.prisma.db.user.findUnique({ where: { id } });
    if (!user || user.status === 'DELETED') throw new DomainError('UNAUTHENTICATED', 'Sessão inválida.');
    return user;
  }

  private async attachInvitations(userId: string, email: string) {
    const invitations = await this.prisma.db.invitation.findMany({ where: { email, status: 'PENDING' } });
    for (const invitation of invitations) {
      await this.prisma.db.membership.create({
        data: { id: uuidv7(), tenantId: invitation.tenantId, userId, role: invitation.role, status: 'INVITED' },
      });
      await this.prisma.db.invitation.update({ where: { id: invitation.id }, data: { status: 'ACCEPTED' } });
    }
  }

  private async issueAuthToken(userId: string, email: string, type: 'VERIFY_EMAIL' | 'RESET_PASSWORD', ttlSeconds: number) {
    const token = randomToken();
    await this.prisma.db.authToken.create({
      data: {
        id: uuidv7(),
        userId,
        type,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
      },
    });
    const path = type === 'VERIFY_EMAIL' ? 'verify-email' : 'reset-password';
    await this.mailer.send({
      to: email,
      subject: type === 'VERIFY_EMAIL' ? 'Confirme seu e-mail no Deliup' : 'Redefina sua senha no Deliup',
      text: `${this.env.APP_URL}/${path}?token=${token}\nToken: ${token}`,
    });
  }

  private async consumeToken(token: string, type: 'VERIFY_EMAIL' | 'RESET_PASSWORD') {
    const row = await this.prisma.db.authToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) {
      throw new DomainError('TOKEN_INVALID', 'Token inválido ou expirado.');
    }
    await this.prisma.db.authToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    return row.userId;
  }

  private async openSession(userId: string, req: Request, res: Response) {
    const absolute = new Date(Date.now() + this.env.SESSION_ABSOLUTE_DAYS * 24 * 60 * 60 * 1000);
    const session = await this.persistSession(userId, uuidv7(), absolute, req);
    return this.tokensFor(userId, session.id, session.refreshToken, res);
  }

  private async persistSession(userId: string, familyId: string, absoluteExpiresAt: Date, req: Request) {
    const refreshToken = randomToken();
    const id = uuidv7();
    await this.prisma.db.session.create({
      data: {
        id,
        userId,
        familyId,
        refreshTokenHash: sha256(refreshToken),
        userAgent: req.header('user-agent')?.slice(0, 200),
        ip: req.ip,
        expiresAt: new Date(Date.now() + this.env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000),
        absoluteExpiresAt,
      },
    });
    return { id, refreshToken };
  }

  private async tokensFor(userId: string, sessionId: string, refreshToken: string, res: Response) {
    const accessToken = await this.jwt.signAsync({ sub: userId, sid: sessionId });
    res.cookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: this.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: this.env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
    return { accessToken, refreshToken, expiresIn: 15 * 60 };
  }

  private clearCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
  }

  private async audit(
    actorId: string | null,
    tenantId: string | null,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Prisma.InputJsonValue,
    ip?: string,
  ) {
    await this.prisma.db.auditLog.create({
      data: { id: uuidv7(), actorId, tenantId, action, entityType, entityId, metadata, ip },
    });
  }
}

function presentAddress(address: {
  id: string;
  label: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
  reference: string | null;
  isPrimary: boolean;
}) {
  return {
    id: address.id,
    label: address.label,
    street: address.street,
    number: address.number,
    complement: address.complement ?? '',
    neighborhood: address.neighborhood,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    reference: address.reference ?? '',
    isPrimary: address.isPrimary,
  };
}

interface AddressInput {
  label?: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
  reference?: string;
  isPrimary?: boolean;
}

function normalizeAddress(input: AddressInput) {
  return {
    label: input.label?.trim() || 'Casa',
    street: input.street.trim(),
    number: input.number.trim(),
    complement: input.complement?.trim() || null,
    neighborhood: input.neighborhood.trim(),
    city: input.city.trim(),
    state: input.state.trim().toUpperCase(),
    postalCode: input.postalCode.replace(/\D/g, ''),
    reference: input.reference?.trim() || null,
    isPrimary: input.isPrimary,
  };
}

function normalizeRole(role: string): MembershipRole {
  const value = role.toUpperCase();
  if (value === 'MANAGER' || value === 'OPERATOR' || value === 'COURIER' || value === 'OWNER') {
    return value;
  }
  throw new DomainError('VALIDATION', 'Papel inválido.');
}
