import { createHmac, randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { Model } from 'mongoose';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import type { UserDocument } from './user.schema.js';
import { UserStatus } from './user.schema.js';
import { UsersService } from './users.service.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';
import { RefreshSession, RefreshSessionDocument } from './refresh-session.schema.js';

export interface ClientContext { ipAddress?: string; userAgent?: string }

@Injectable()
export class AuthService {
  private readonly refreshSecret: string;
  private readonly refreshDays: number;
  private readonly accessSeconds: number;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly securityEvents: SecurityEventsService,
    @InjectModel(RefreshSession.name)
    private readonly sessions: Model<RefreshSessionDocument>,
  ) {
    this.refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.refreshDays = config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS');
    this.accessSeconds = config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS');
  }

  async register(input: RegisterDto, context: ClientContext) {
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
    const user = await this.users.createSelfRegistered({
      name: input.name.trim(),
      email: input.email,
      passwordHash,
    });
    return this.createSession(user, context);
  }

  async login(input: LoginDto, context: ClientContext) {
    const user = await this.users.findByEmailWithPassword(input.email);
    const valid = user && user.status === UserStatus.ACTIVE
      ? await argon2.verify(user.passwordHash, input.password)
      : false;

    if (!valid || !user) {
      await this.securityEvents.record({
        type: SecurityEventType.LOGIN_FAILED,
        severity: 'MEDIUM',
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        method: 'POST',
        endpoint: '/api/auth/login',
        reason: 'Invalid authentication attempt',
      });
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.createSession(user, context);
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.sessions.deleteOne({ tokenHash: this.hashRefreshToken(refreshToken) });
    }
  }

  private async createSession(user: UserDocument, context: ClientContext) {
    const sessionId = randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, type: 'access' },
      { expiresIn: this.accessSeconds },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, sid: sessionId, type: 'refresh' },
      { secret: this.refreshSecret, expiresIn: this.refreshDays * 86_400 },
    );
    await this.sessions.create({
      userId: user._id,
      sessionId,
      tokenHash: this.hashRefreshToken(refreshToken),
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      expiresAt: new Date(Date.now() + this.refreshDays * 86_400_000),
    });
    return {
      accessToken,
      expiresIn: this.accessSeconds,
      refreshToken,
      user: this.publicUser(user),
    };
  }

  private publicUser(user: UserDocument) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId ? String(user.departmentId) : null,
      status: user.status,
    };
  }

  private hashRefreshToken(token: string) {
    return createHmac('sha256', this.refreshSecret).update(token).digest('hex');
  }
}
