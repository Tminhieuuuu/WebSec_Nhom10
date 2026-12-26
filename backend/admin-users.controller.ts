import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from './audit.service.js';
import { AuditAction } from './audit-log.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';
import type { AuthUser } from './auth-user.type.js';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';
import { Role, UserStatus } from './user.schema.js';
import { UsersService } from './users.service.js';
import { DepartmentsService } from './departments.service.js';
import { DepartmentStatus } from './department.schema.js';
import { AdminUserQueryDto, CreateAdminUserDto, UpdateAdminUserDto } from './admin-user.dto.js';

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminUsersController {
  constructor(private readonly users: UsersService, private readonly departments: DepartmentsService, private readonly audit: AuditService) {}

  @Get() list(@Query() query: AdminUserQueryDto) { return this.users.list(query); }

  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  @Post()
  async create(@Body() input: CreateAdminUserDto, @CurrentUser() actor: AuthUser, @Req() request: Request) {
    await this.assertActiveDepartment(input.departmentId);
    const user = await this.users.createManaged(input);
    await this.audit.record({ action: AuditAction.USER_CREATED, actorId: actor.id, resourceType: 'User', resourceId: user.id, details: { role: user.role }, ipAddress: request.ip });
    return user;
  }

  @Patch(':id')
  async update(@Param('id', ParseObjectIdPipe) id: string, @Body() input: UpdateAdminUserDto, @CurrentUser() actor: AuthUser, @Req() request: Request) {
    if (id === actor.id && input.status === UserStatus.DISABLED) throw new ForbiddenException('You cannot disable your own account');
    if (input.departmentId !== undefined) await this.assertActiveDepartment(input.departmentId);
    const before = await this.users.findById(id);
    if (!before) throw new NotFoundException('User not found');
    const user = await this.users.updateManaged(id, input);
    if (input.role && input.role !== before.role) await this.audit.record({ action: AuditAction.USER_ROLE_CHANGED, actorId: actor.id, resourceType: 'User', resourceId: id, details: { from: before.role, to: input.role }, ipAddress: request.ip });
    if (input.status === UserStatus.DISABLED && before.status !== UserStatus.DISABLED) await this.audit.record({ action: AuditAction.USER_DISABLED, actorId: actor.id, resourceType: 'User', resourceId: id, ipAddress: request.ip });
    return user;
  }

  private async assertActiveDepartment(departmentId?: string | null) {
    if (!departmentId) return;
    const department = await this.departments.findById(departmentId);
    if (!department || department.status !== DepartmentStatus.ACTIVE) throw new BadRequestException('departmentId must reference an active department');
  }

  @Delete(':id')
  @HttpCode(200)
  async disable(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() actor: AuthUser, @Req() request: Request) {
    if (id === actor.id) throw new ForbiddenException('You cannot disable your own account');
    const user = await this.users.disable(id);
    if (!user) throw new NotFoundException('User not found');
    await this.audit.record({ action: AuditAction.USER_DISABLED, actorId: actor.id, resourceType: 'User', resourceId: id, ipAddress: request.ip });
    return user;
  }
}
