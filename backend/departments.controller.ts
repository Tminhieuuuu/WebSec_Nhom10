import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from './audit.service.js';
import { AuditAction } from './audit-log.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';
import type { AuthUser } from './auth-user.type.js';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';
import { Role } from './user.schema.js';
import { CreateDepartmentDto, UpdateDepartmentDto } from './department.dto.js';
import { DepartmentsService } from './departments.service.js';

@Controller('departments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService, private readonly audit: AuditService) {}
  @Get()
  list() { return this.departments.list(); }

  @Get(':id') async get(@Param('id', ParseObjectIdPipe) id: string) { const item = await this.departments.findById(id); if (!item) throw new NotFoundException('Department not found'); return item; }

  @Post() @Roles(Role.ADMIN)
  async create(@Body() input: CreateDepartmentDto, @CurrentUser() actor: AuthUser, @Req() request: Request) {
    const item = await this.departments.create(input);
    await this.audit.record({ action: AuditAction.DEPARTMENT_CREATED, actorId: actor.id, resourceType: 'Department', resourceId: item.id, ipAddress: request.ip });
    return item;
  }

  @Patch(':id') @Roles(Role.ADMIN)
  async update(@Param('id', ParseObjectIdPipe) id: string, @Body() input: UpdateDepartmentDto, @CurrentUser() actor: AuthUser, @Req() request: Request) {
    const item = await this.departments.update(id, input); if (!item) throw new NotFoundException('Department not found');
    await this.audit.record({ action: AuditAction.DEPARTMENT_UPDATED, actorId: actor.id, resourceType: 'Department', resourceId: id, details: { fields: Object.keys(input) }, ipAddress: request.ip }); return item;
  }

  @Delete(':id') @Roles(Role.ADMIN)
  async archive(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() actor: AuthUser, @Req() request: Request) {
    const item = await this.departments.archive(id); if (!item) throw new NotFoundException('Department not found');
    await this.audit.record({ action: AuditAction.DEPARTMENT_ARCHIVED, actorId: actor.id, resourceType: 'Department', resourceId: id, ipAddress: request.ip }); return item;
  }
}
