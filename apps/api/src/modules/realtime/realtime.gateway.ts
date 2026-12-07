import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { AppEnv } from '@deliup/config';
import { orderRoom, restaurantRoom, userRoom } from '@deliup/contracts';
import { DomainError } from '@deliup/domain';
import type { Server, Socket } from 'socket.io';
import { ENV } from '../../env.token';
import { PrismaService } from '../../infrastructure/prisma.service';

@Injectable()
@WebSocketGateway({ namespace: '/realtime', cors: { origin: true, credentials: true } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = (client.handshake.auth?.token as string | undefined) ?? (client.handshake.auth?.ticket as string | undefined);
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; sid?: string; purpose?: string }>(token ?? '');
      client.data.userId = payload.sub;
    } catch {
      client.disconnect();
    }
  }

  @SubscribeMessage('subscribe')
  async subscribe(@ConnectedSocket() client: Socket, @MessageBody() body: { room?: string }) {
    const userId = client.data.userId as string | undefined;
    if (!userId || !body.room) return { ok: false };
    if (body.room === 'merchant:current') {
      const memberships = await this.prisma.db.membership.findMany({
        where: { userId, status: 'ACTIVE' },
        include: { tenant: { include: { restaurant: true } } },
      });
      const restaurants = memberships.flatMap((membership) =>
        membership.tenant.restaurant ? [membership.tenant.restaurant.id] : [],
      );
      if (restaurants.length === 0) return { ok: false };
      await client.join(restaurants.map((id) => restaurantRoom(id)));
      return { ok: true };
    }
    const allowed = await this.canJoin(userId, body.room);
    if (!allowed) return { ok: false };
    await client.join(body.room);
    return { ok: true };
  }

  issueTicket(userId: string, sessionId: string) {
    const ticket = this.jwt.sign({ sub: userId, sid: sessionId, purpose: 'realtime' }, { expiresIn: '5m' });
    const url = `${this.env.APP_URL.replace(/\/$/, '')}/realtime`;
    return { ticket, url };
  }

  private async canJoin(userId: string, room: string): Promise<boolean> {
    if (room === userRoom(userId)) return true;
    if (room.startsWith('order:')) {
      const orderId = room.slice('order:'.length);
      const order = await this.prisma.db.order.findUnique({
        where: { id: orderId },
        include: { delivery: true, restaurant: true },
      });
      if (!order) return false;
      if (order.customerId === userId || order.delivery?.courierUserId === userId) return true;
      const membership = await this.prisma.db.membership.findUnique({
        where: { tenantId_userId: { tenantId: order.tenantId, userId } },
      });
      return membership?.status === 'ACTIVE';
    }
    if (room.startsWith('restaurant:') || room === restaurantRoom('')) {
      const restaurantId = room.startsWith('restaurant:') ? room.slice('restaurant:'.length) : '';
      const restaurant = await this.prisma.db.restaurant.findUnique({ where: { id: restaurantId } });
      if (!restaurant) return false;
      const membership = await this.prisma.db.membership.findUnique({
        where: { tenantId_userId: { tenantId: restaurant.tenantId, userId } },
      });
      return membership?.status === 'ACTIVE';
    }
    if (room === orderRoom('invalid')) throw new DomainError('NOT_FOUND', 'Sala inválida.');
    return false;
  }
}
