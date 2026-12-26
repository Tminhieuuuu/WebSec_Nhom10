import { SkipThrottle } from '@nestjs/throttler';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from './audit.service.js';
import { AuditAction } from './audit-log.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';
import type { AuthUser } from './auth-user.type.js';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';
import { CreateFolderDto, UpdateFolderDto } from './folder.dto.js';
import { FoldersService } from './folders.service.js';

@SkipThrottle({ auth: true })
@Controller('folders')
@UseGuards(JwtAuthGuard)
export class FoldersController {
  constructor(
    private readonly folders: FoldersService,
    private readonly audit: AuditService,
  ) {}
  @Get() list(@CurrentUser() user: AuthUser) {
    return this.folders.list(user);
  }
  @Get(':id') get(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.folders.getAuthorized(id, user);
  }
  @Post() async create(
    @Body() input: CreateFolderDto,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    const item = await this.folders.create(input, user);
    await this.audit.record({
      action: AuditAction.FOLDER_CREATED,
      actorId: user.id,
      resourceType: 'Folder',
      resourceId: item.id,
      ipAddress: request.ip,
    });
    return item;
  }
  @Patch(':id') async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() input: UpdateFolderDto,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    const item = await this.folders.update(id, input, user);
    await this.audit.record({
      action: AuditAction.FOLDER_UPDATED,
      actorId: user.id,
      resourceType: 'Folder',
      resourceId: id,
      details: { fields: Object.keys(input) },
      ipAddress: request.ip,
    });
    return item;
  }
  @Delete(':id') @HttpCode(204) async remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    await this.folders.remove(id, user);
    await this.audit.record({
      action: AuditAction.FOLDER_DELETED,
      actorId: user.id,
      resourceType: 'Folder',
      resourceId: id,
      ipAddress: request.ip,
    });
  }
}
