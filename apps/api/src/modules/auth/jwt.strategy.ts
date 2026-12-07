import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { AppEnv } from '@deliup/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ENV } from '../../env.token';
import { PrismaService } from '../../infrastructure/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(ENV) env: AppEnv,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: env.JWT_ACCESS_SECRET,
      ignoreExpiration: false,
    });
  }

  async validate(payload: { sub?: string; sid?: string; purpose?: string }) {
    if (!payload.sub || !payload.sid || payload.purpose === 'realtime') {
      throw new UnauthorizedException();
    }
    const session = await this.prisma.db.session.findUnique({
      where: { id: payload.sid },
      include: { user: true },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
      throw new UnauthorizedException();
    }
    if (session.user.status === 'SUSPENDED' || session.user.status === 'DELETED') {
      throw new UnauthorizedException();
    }
    return {
      id: session.user.id,
      email: session.user.email,
      status: session.user.status,
      isPlatformAdmin: session.user.isPlatformAdmin,
      sessionId: session.id,
    };
  }
}
