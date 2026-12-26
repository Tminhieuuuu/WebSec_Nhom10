import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';
import type { AuthUser } from './auth-user.type.js';
import { AuditService } from './audit.service.js';
import { AuditQueryDto } from './audit-query.dto.js';

@Controller('activity')
@UseGuards(JwtAuthGuard)
export class ActivityController {
  constructor(private readonly audit: AuditService) {}
  @Get()
  list(@Query() query: AuditQueryDto, @CurrentUser() user: AuthUser) {
    return this.audit.listForActor(query, user.id);
  }
}
