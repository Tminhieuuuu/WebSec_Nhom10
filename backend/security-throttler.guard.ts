import { ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerGuard, getOptionsToken, getStorageToken } from '@nestjs/throttler';
import type { ThrottlerLimitDetail, ThrottlerModuleOptions, ThrottlerStorage } from '@nestjs/throttler';
import type { Request } from 'express';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import type { AuthUser } from './auth-user.type.js';

@Injectable()
export class SecurityThrottlerGuard extends ThrottlerGuard {
  constructor(@Inject(getOptionsToken()) options: ThrottlerModuleOptions, @Inject(getStorageToken()) storage: ThrottlerStorage, reflector: Reflector, private readonly events: SecurityEventsService) { super(options, storage, reflector); }
  protected override async throwThrottlingException(context: ExecutionContext, detail: ThrottlerLimitDetail) {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    await this.events.record({ type: SecurityEventType.RATE_LIMIT_BLOCKED, severity: 'HIGH', userId: request.user?.id, ipAddress: request.ip, userAgent: request.get('user-agent'), method: request.method, endpoint: request.originalUrl, reason: `Rate limit ${detail.limit} requests per ${detail.ttl}ms exceeded` });
    return super.throwThrottlingException(context, detail);
  }
}
