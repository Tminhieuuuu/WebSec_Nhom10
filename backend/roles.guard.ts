import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import { Role } from './user.schema.js';
import type { AuthUser } from './auth-user.type.js';
import { ROLES_KEY } from './roles.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly events: SecurityEventsService) {}
  async canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const request = context.switchToHttp().getRequest<Request & { user: AuthUser }>();
    if (request.user && roles.includes(request.user.role)) return true;
    await this.events.record({ type: SecurityEventType.PRIVILEGE_VIOLATION, severity: 'HIGH', userId: request.user?.id, ipAddress: request.ip, userAgent: request.get('user-agent'), method: request.method, endpoint: request.originalUrl, reason: 'Role requirement was not satisfied' });
    throw new ForbiddenException('You do not have permission to perform this action');
  }
}
