import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service.js';
import { AuditQueryDto } from './audit-query.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';
import { Role } from './user.schema.js';

@Controller('admin/audit-logs') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.ADMIN)
export class AdminAuditController {
  constructor(private readonly audit: AuditService) {}
  @Get() list(@Query() query: AuditQueryDto) { return this.audit.list(query); }
}
