import { createHmac, randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import type { UserDocument } from './user.schema.js';
import { UserStatus } from './user.schema.js';
import { UsersService } from './users.service.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';
import { RefreshSession, RefreshSessionDocument } from './refresh-session.schema.js';

export interface ClientContext { ipAddress?: string; userAgent?: string }
interface RefreshPayload { sub: string; sid: string; type: 'refresh' }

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

  async refresh(refreshToken: string, context: ClientContext) {
    let payload: RefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
      if (payload.type !== 'refresh') throw new Error('wrong token type');
    } catch {
      await this.recordInvalidToken(context, 'Refresh token verification failed');
      throw new UnauthorizedException('Invalid session');
    }

    if (!Types.ObjectId.isValid(payload.sub)) {
      await this.recordInvalidToken(context, 'Refresh token subject was invalid');
      throw new UnauthorizedException('Invalid session');
    }

    const tokenHash = this.hashRefreshToken(refreshToken);
    const session = await this.sessions.findOneAndDelete({
      tokenHash,
      userId: new Types.ObjectId(payload.sub),
      sessionId: payload.sid,
      expiresAt: { $gt: new Date() },
    });
    const user = session ? await this.users.findActiveById(payload.sub) : null;
    if (!session || !user) {
      await this.recordInvalidToken(context, 'Refresh token was revoked, expired, or replayed');
      throw new UnauthorizedException('Invalid session');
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

  private recordInvalidToken(context: ClientContext, reason: string) {
    return this.securityEvents.record({
      type: SecurityEventType.INVALID_TOKEN,
      severity: 'MEDIUM',
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      method: 'POST',
      endpoint: '/api/auth/refresh',
      reason,
    });
  }
}
