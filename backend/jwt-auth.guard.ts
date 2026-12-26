import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly events: SecurityEventsService) { super(); }
  override async canActivate(context: ExecutionContext) {
    try { return await super.canActivate(context) as boolean; }
    catch (error) {
      const request = context.switchToHttp().getRequest<Request>();
      await this.events.record({ type: SecurityEventType.INVALID_TOKEN, severity: 'MEDIUM', ipAddress: request.ip, userAgent: request.get('user-agent'), method: request.method, endpoint: request.originalUrl, reason: 'Missing, invalid, or expired access token' });
      throw error;
    }
  }
}
