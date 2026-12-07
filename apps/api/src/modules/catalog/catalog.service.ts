import { Injectable } from '@nestjs/common';
import { DomainError, isRestaurantOpen, normalizePostalCode } from '@deliup/domain';
import { hmacSha256, safeEqual, uuidv7 } from '@deliup/utils';
import { IdentityService } from '../identity/identity.service';
import { PrismaService } from '../../infrastructure/prisma.service';
import { Inject } from '@nestjs/common';
import type { AppEnv } from '@deliup/config';
import { ENV } from '../../env.token';
import { createReadStream } from 'node:fs';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Response } from 'express';

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  async listFavorites(userId: string) {
    const rows = await this.prisma.db.favorite.findMany({
      where: { userId },
      include: { restaurant: { include: { zones: { where: { active: true } }, schedules: true, specialDays: true } } },
    });
    return { items: rows.map((row) => this.summary(row.restaurant)) };
  }

  async addFavorite(userId: string, restaurantId: string) {
    const restaurant = await this.prisma.db.restaurant.findFirst({ where: { id: restaurantId, status: 'ACTIVE' } });
    if (!restaurant) throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    await this.prisma.db.favorite.upsert({
      where: { userId_restaurantId: { userId, restaurantId } },
      update: {},
      create: { userId, restaurantId },
    });
  }

  async removeFavorite(userId: string, restaurantId: string) {
    await this.prisma.db.favorite.deleteMany({ where: { userId, restaurantId } });
  }

  async search(query: { q?: string; postalCode?: string; cursor?: string; limit?: number }) {
    const limit = Math.min(Math.max(query.limit ?? 24, 1), 100);
    const restaurants = await this.prisma.db.restaurant.findMany({
      where: {
        status: 'ACTIVE',
        ...(query.q ? { name: { contains: query.q, mode: 'insensitive' } } : {}),
      },
      include: { zones: { where: { active: true } }, schedules: true, specialDays: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
    const cep = query.postalCode ? normalizePostalCode(query.postalCode) : null;
    const filtered = restaurants.filter((restaurant) => {
      if (cep === null) return true;
      return restaurant.zones.some((zone) => zone.active && cep >= zone.cepStart && cep <= zone.cepEnd);
    });
    const items = filtered.slice(0, limit).map((restaurant) => this.summary(restaurant));
    return { items, nextCursor: null, facets: { categories: [] } };
  }

  async publicRestaurant(slug: string) {
    const restaurant = await this.activeBySlug(slug);
    return this.summary(restaurant);
  }

  async menu(slug: string) {
    const restaurant = await this.prisma.db.restaurant.findUnique({
      where: { slug },
      include: {
        zones: { where: { active: true } },
        schedules: true,
        specialDays: true,
        categories: {
          where: { deletedAt: null, active: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            products: {
              where: { deletedAt: null },
              orderBy: { sortOrder: 'asc' },
              include: { groups: { orderBy: { sortOrder: 'asc' }, include: { options: { orderBy: { sortOrder: 'asc' } } } } },
            },
          },
        },
      },
    });
    if (!restaurant || restaurant.status !== 'ACTIVE') {
      throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    }
    return {
      restaurant: {
        ...this.summary(restaurant),
        logoUrl: restaurant.logoAssetId ? this.signedPath(restaurant.logoAssetId) : null,
        addressLine: `${restaurant.street}, ${restaurant.number} - ${restaurant.city}`,
        categories: restaurant.categories.map((category) => category.name),
      },
      categories: restaurant.categories.map((category) => ({
        id: category.id,
        name: category.name,
        products: category.products.map((product) => ({
          id: product.id,
          categoryId: product.categoryId,
          name: product.name,
          description: product.description,
          priceCents: product.priceCents,
          available: product.active,
          imageUrl: product.imageAssetId ? this.signedPath(product.imageAssetId) : null,
          modifierGroups: product.groups.map((group) => ({
            id: group.id,
            name: group.name,
            required: group.required || group.minSelect > 0,
            min: group.required ? Math.max(group.minSelect, 1) : group.minSelect,
            max: group.maxSelect,
            options: group.options.map((option) => ({
              id: option.id,
              name: option.name,
              priceDeltaCents: option.priceDeltaCents,
              available: option.active,
            })),
          })),
        })),
      })),
    };
  }

  async createRestaurant(userId: string, input: RestaurantInput) {
    const slug = input.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new DomainError('VALIDATION', 'Slug inválido.');
    }
    const taken = await this.prisma.db.restaurant.findUnique({ where: { slug } });
    if (taken) throw new DomainError('SLUG_TAKEN', 'Slug já utilizado.');
    const plan = await this.prisma.db.platformPlan.findUnique({ where: { code: 'STARTER' } });
    const tenantId = uuidv7();
    const restaurantId = uuidv7();
    await this.prisma.db.$transaction(async (tx) => {
      await tx.tenant.create({ data: { id: tenantId, name: input.name.trim() } });
      await tx.membership.create({
        data: { id: uuidv7(), tenantId, userId, role: 'OWNER', status: 'ACTIVE' },
      });
      await tx.restaurant.create({
        data: {
          id: restaurantId,
          tenantId,
          planId: plan?.id,
          slug,
          name: input.name.trim(),
          description: input.description?.trim() ?? '',
          phone: input.phone,
          street: input.street,
          number: input.number,
          complement: input.complement,
          neighborhood: input.neighborhood,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode.replace(/\D/g, ''),
          timezone: input.timezone ?? 'America/Sao_Paulo',
          status: 'PENDING_APPROVAL',
        },
      });
    });
    return { id: restaurantId, slug, status: 'PENDING_APPROVAL' };
  }

  async merchantRestaurant(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    const zone = await this.prisma.db.deliveryZone.findFirst({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: { feeCents: 'asc' },
    });
    return {
      name: restaurant.name,
      phone: restaurant.phone,
      minimumOrderCents: restaurant.minOrderCents,
      deliveryFeeCents: zone?.feeCents ?? null,
    };
  }

  async updateRestaurant(userId: string, restaurantId: string | undefined, input: { name?: string; minimumOrderCents?: number | null; phone?: string }) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    await this.prisma.db.restaurant.update({
      where: { id: restaurant.id },
      data: {
        name: input.name?.trim(),
        phone: input.phone,
        minOrderCents: input.minimumOrderCents ?? undefined,
      },
    });
    await this.audit(userId, restaurant.tenantId, 'restaurant.updated', restaurant.id, { name: input.name ?? null });
  }

  async categories(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const items = await this.prisma.db.category.findMany({
      where: { restaurantId: restaurant.id, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });
    return {
      items: items.map((category) => ({
        id: category.id,
        name: category.name,
        description: category.description,
        active: category.active,
        productCount: category._count.products,
      })),
    };
  }

  async createCategory(userId: string, restaurantId: string | undefined, input: { name: string; description?: string; active?: boolean }) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const duplicate = await this.prisma.db.category.findFirst({
      where: { restaurantId: restaurant.id, name: input.name.trim(), deletedAt: null },
    });
    if (duplicate) throw new DomainError('CONFLICT', 'Categoria já existe.');
    await this.prisma.db.category.create({
      data: {
        id: uuidv7(),
        tenantId: restaurant.tenantId,
        restaurantId: restaurant.id,
        name: input.name.trim(),
        description: input.description?.trim() ?? '',
        active: input.active ?? true,
      },
    });
  }

  async deleteCategory(userId: string, restaurantId: string | undefined, categoryId: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const products = await this.prisma.db.product.count({
      where: { categoryId, restaurantId: restaurant.id, deletedAt: null },
    });
    if (products > 0) throw new DomainError('CATEGORY_IN_USE', 'A categoria ainda tem produtos.');
    await this.prisma.db.category.updateMany({
      where: { id: categoryId, restaurantId: restaurant.id },
      data: { deletedAt: new Date(), active: false },
    });
  }

  async products(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const items = await this.prisma.db.product.findMany({
      where: { restaurantId: restaurant.id, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });
    return {
      items: items.map((product) => ({
        id: product.id,
        name: product.name,
        priceCents: product.priceCents,
        available: product.active,
        categoryId: product.categoryId,
      })),
    };
  }

  async saveProduct(
    userId: string,
    restaurantId: string | undefined,
    input: { name: string; description?: string; priceCents: number; categoryId: string; available: boolean },
    productId?: string,
  ) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    if (!Number.isInteger(input.priceCents) || input.priceCents < 0) {
      throw new DomainError('VALIDATION', 'Preço inválido.');
    }
    const category = await this.prisma.db.category.findFirst({
      where: { id: input.categoryId, restaurantId: restaurant.id, deletedAt: null },
    });
    if (!category) throw new DomainError('NOT_FOUND', 'Categoria não encontrada.');
    if (productId) {
      const current = await this.prisma.db.product.findFirst({ where: { id: productId, restaurantId: restaurant.id } });
      if (!current) throw new DomainError('NOT_FOUND', 'Produto não encontrado.');
      await this.prisma.db.product.update({
        where: { id: productId },
        data: {
          name: input.name.trim(),
          description: input.description?.trim() ?? '',
          priceCents: input.priceCents,
          categoryId: input.categoryId,
          active: input.available,
        },
      });
      if (current.priceCents !== input.priceCents) {
        await this.audit(userId, restaurant.tenantId, 'product.price_changed', productId, {
          from: current.priceCents,
          to: input.priceCents,
        });
      }
      return;
    }
    await this.prisma.db.product.create({
      data: {
        id: uuidv7(),
        tenantId: restaurant.tenantId,
        restaurantId: restaurant.id,
        categoryId: input.categoryId,
        name: input.name.trim(),
        description: input.description?.trim() ?? '',
        priceCents: input.priceCents,
        active: input.available,
      },
    });
  }

  async setAvailability(userId: string, restaurantId: string | undefined, productId: string, available: boolean) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const result = await this.prisma.db.product.updateMany({
      where: { id: productId, restaurantId: restaurant.id, deletedAt: null },
      data: { active: available },
    });
    if (result.count !== 1) throw new DomainError('NOT_FOUND', 'Produto não encontrado.');
  }

  async coupons(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'coupons.write');
    const items = await this.prisma.db.coupon.findMany({
      where: { restaurantId: restaurant.id, deletedAt: null },
      include: { _count: { select: { redemptions: true } } },
    });
    return {
      items: items.map((coupon) => ({
        id: coupon.id,
        code: coupon.code,
        type: coupon.type === 'PERCENT' ? 'percent' : 'fixed',
        value: coupon.type === 'PERCENT' ? (coupon.percentBps ?? 0) / 100 : (coupon.amountCents ?? 0),
        active: coupon.active,
        usedCount: coupon._count.redemptions,
      })),
    };
  }

  async createCoupon(
    userId: string,
    restaurantId: string | undefined,
    input: { code: string; type: 'percent' | 'fixed'; value: number; active?: boolean },
  ) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'coupons.write');
    const code = input.code.trim().toUpperCase();
    await this.prisma.db.coupon.create({
      data: {
        id: uuidv7(),
        tenantId: restaurant.tenantId,
        restaurantId: restaurant.id,
        code,
        type: input.type === 'percent' ? 'PERCENT' : 'FIXED',
        percentBps: input.type === 'percent' ? Math.round(input.value * 100) : null,
        amountCents: input.type === 'fixed' ? Math.round(input.value) : null,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        active: input.active ?? true,
      },
    });
  }

  async schedule(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    const intervals = await this.prisma.db.restaurantSchedule.findMany({ where: { restaurantId: restaurant.id } });
    return {
      days: WEEKDAYS.map((label, weekday) => {
        const day = intervals.filter((interval) => interval.weekday === weekday);
        return {
          weekday: label,
          closed: day.length === 0,
          intervals: day.map((interval) => ({ start: interval.openTime, end: interval.closeTime })),
        };
      }),
    };
  }

  async replaceSchedule(
    userId: string,
    restaurantId: string | undefined,
    days: Array<{ weekday: number; openTime: string; closeTime: string }>,
  ) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    await this.prisma.db.$transaction(async (tx) => {
      await tx.restaurantSchedule.deleteMany({ where: { restaurantId: restaurant.id } });
      if (days.length) {
        await tx.restaurantSchedule.createMany({
          data: days.map((day) => ({
            id: uuidv7(),
            restaurantId: restaurant.id,
            weekday: day.weekday,
            openTime: day.openTime,
            closeTime: day.closeTime,
          })),
        });
      }
    });
  }

  async zones(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    const items = await this.prisma.db.deliveryZone.findMany({ where: { restaurantId: restaurant.id } });
    return { items };
  }

  async saveZone(
    userId: string,
    restaurantId: string | undefined,
    input: { name: string; cepStart: string; cepEnd: string; feeCents: number; etaMinutes: number },
    zoneId?: string,
  ) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    const cepStart = normalizePostalCode(input.cepStart);
    const cepEnd = normalizePostalCode(input.cepEnd);
    if (cepEnd < cepStart) throw new DomainError('VALIDATION', 'Faixa de CEP inválida.');
    const data = { name: input.name, cepStart, cepEnd, feeCents: input.feeCents, etaMinutes: input.etaMinutes, active: true };
    if (zoneId) {
      await this.prisma.db.deliveryZone.updateMany({ where: { id: zoneId, restaurantId: restaurant.id }, data });
      return;
    }
    await this.prisma.db.deliveryZone.create({ data: { id: uuidv7(), restaurantId: restaurant.id, ...data } });
  }

  async setManual(userId: string, restaurantId: string | undefined, open: boolean) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'restaurant.settings');
    await this.prisma.db.restaurant.update({
      where: { id: restaurant.id },
      data: { isManuallyClosed: !open },
    });
  }

  async upload(userId: string, restaurantId: string | undefined, kind: 'LOGO' | 'COVER' | 'PRODUCT', file: Express.Multer.File, productId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const mime = detectImage(file.buffer);
    if (!mime) throw new DomainError('UPLOAD_REJECTED', 'Envie uma imagem JPEG, PNG ou WebP.');
    if (file.size > this.env.UPLOAD_MAX_BYTES) throw new DomainError('UPLOAD_REJECTED', 'Arquivo acima do limite.');
    const assetId = uuidv7();
    const key = `${restaurant.tenantId}/${assetId}`;
    const path = join(this.env.STORAGE_LOCAL_DIR, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.buffer);
    await this.prisma.db.fileAsset.create({
      data: {
        id: assetId,
        tenantId: restaurant.tenantId,
        ownerUserId: userId,
        kind,
        key,
        mime,
        sizeBytes: file.size,
      },
    });
    if (kind === 'LOGO') await this.prisma.db.restaurant.update({ where: { id: restaurant.id }, data: { logoAssetId: assetId } });
    if (kind === 'COVER') await this.prisma.db.restaurant.update({ where: { id: restaurant.id }, data: { coverAssetId: assetId } });
    if (kind === 'PRODUCT' && productId) {
      await this.prisma.db.product.updateMany({
        where: { id: productId, restaurantId: restaurant.id },
        data: { imageAssetId: assetId },
      });
    }
    return { id: assetId, url: this.signedPath(assetId) };
  }

  async stream(assetId: string, exp: string, sig: string, res: Response) {
    const expires = Number(exp);
    if (!Number.isFinite(expires) || expires < Date.now()) {
      throw new DomainError('NOT_FOUND', 'Mídia não encontrada.');
    }
    const expected = hmacSha256(this.env.COOKIE_SECRET, `${assetId}.${exp}`);
    if (!safeEqual(expected, sig)) {
      throw new DomainError('NOT_FOUND', 'Mídia não encontrada.');
    }
    const asset = await this.prisma.db.fileAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new DomainError('NOT_FOUND', 'Mídia não encontrada.');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Type', asset.mime);
    createReadStream(join(this.env.STORAGE_LOCAL_DIR, asset.key)).pipe(res);
  }

  async removeAsset(userId: string, restaurantId: string | undefined, assetId: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'catalog.write');
    const asset = await this.prisma.db.fileAsset.findFirst({ where: { id: assetId, tenantId: restaurant.tenantId } });
    if (!asset) throw new DomainError('NOT_FOUND', 'Mídia não encontrada.');
    await unlink(join(this.env.STORAGE_LOCAL_DIR, asset.key)).catch(() => undefined);
    await this.prisma.db.fileAsset.delete({ where: { id: assetId } });
  }

  signedPath(assetId: string): string {
    const exp = String(Date.now() + 60 * 60 * 1000);
    const sig = hmacSha256(this.env.COOKIE_SECRET, `${assetId}.${exp}`);
    return `${this.env.APP_URL}/api/v1/media/${assetId}?exp=${exp}&sig=${sig}`;
  }

  private summary(restaurant: RestaurantShape) {
    const open = isRestaurantOpen({
      now: new Date(),
      timeZone: restaurant.timezone,
      status: restaurant.status,
      isManuallyClosed: restaurant.isManuallyClosed,
      intervals: restaurant.schedules ?? [],
      specialDays: (restaurant.specialDays ?? []).map((day) => ({
        date: day.date.toISOString().slice(0, 10),
        closed: day.closed,
        openTime: day.openTime,
        closeTime: day.closeTime,
      })),
    });
    const fees = (restaurant.zones ?? []).filter((zone) => zone.active).map((zone) => zone.feeCents);
    const etas = (restaurant.zones ?? []).filter((zone) => zone.active).map((zone) => zone.etaMinutes);
    return {
      id: restaurant.id,
      slug: restaurant.slug,
      name: restaurant.name,
      description: restaurant.description,
      imageUrl: restaurant.coverAssetId ? this.signedPath(restaurant.coverAssetId) : null,
      isOpen: open,
      ratingAverage: restaurant.ratingCount ? Math.round((restaurant.ratingSum / restaurant.ratingCount) * 100) / 100 : null,
      ratingCount: restaurant.ratingCount,
      etaMinMinutes: etas.length ? Math.min(...etas) : null,
      etaMaxMinutes: etas.length ? Math.max(...etas) : null,
      deliveryFeeCents: fees.length ? Math.min(...fees) : null,
      promotionLabel: null,
      minOrderCents: restaurant.minOrderCents,
    };
  }

  private async activeBySlug(slug: string) {
    const restaurant = await this.prisma.db.restaurant.findUnique({
      where: { slug },
      include: { zones: true, schedules: true, specialDays: true },
    });
    if (!restaurant || restaurant.status !== 'ACTIVE') throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    return restaurant;
  }

  private async audit(actorId: string, tenantId: string, action: string, entityId: string, metadata: Record<string, unknown>) {
    await this.prisma.db.auditLog.create({
      data: {
        id: uuidv7(),
        actorId,
        tenantId,
        action,
        entityType: 'Restaurant',
        entityId,
        metadata: metadata as object,
      },
    });
  }
}

function detectImage(buffer: Buffer): string | null {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length > 12 && buffer.subarray(0, 8).equals(png)) return 'image/png';
  if (buffer.length > 12 && buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

interface RestaurantInput {
  name: string;
  slug: string;
  description?: string;
  phone?: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
  timezone?: string;
}

interface RestaurantShape {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: string;
  timezone: string;
  isManuallyClosed: boolean;
  ratingSum: number;
  ratingCount: number;
  minOrderCents: number;
  coverAssetId: string | null;
  schedules?: Array<{ weekday: number; openTime: string; closeTime: string }>;
  specialDays?: Array<{ date: Date; closed: boolean; openTime: string | null; closeTime: string | null }>;
  zones?: Array<{ active: boolean; feeCents: number; etaMinutes: number; cepStart: number; cepEnd: number }>;
}
