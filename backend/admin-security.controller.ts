import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';
import { SecurityEventQueryDto } from './security-event-query.dto.js';
import { SecurityEventsService } from './security-events.service.js';
import { Role } from './user.schema.js';

@Controller('admin/security') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.ADMIN)
export class AdminSecurityController {
  constructor(private readonly events: SecurityEventsService) {}
  @Get('events') list(@Query() query: SecurityEventQueryDto) { return this.events.list(query); }
  @Get('summary') summary(@Query() query: SecurityEventQueryDto) { return this.events.summary(query); }
}
