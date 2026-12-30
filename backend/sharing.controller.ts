import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from './audit.service.js';
import { AuditAction } from './audit-log.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';
import type { AuthUser } from './auth-user.type.js';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';
import { CreateShareDto, ShareQueryDto, UpdateShareDto } from './share.dto.js';
import { SharingService } from './sharing.service.js';

@Controller('shares')
@UseGuards(JwtAuthGuard)
export class SharingController {
  constructor(private readonly sharing: SharingService, private readonly audit: AuditService) {}

  @Get('recipients')
  recipients(@CurrentUser() user: AuthUser) { return this.sharing.recipients(user.id); }

  @Get('received')
  received(@Query() query: ShareQueryDto, @CurrentUser() user: AuthUser) { return this.sharing.received(query, user); }

  @Get('document/:documentId')
  list(@Param('documentId', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) { return this.sharing.listForDocument(id, user); }

  @Post('document/:documentId')
  async create(@Param('documentId', ParseObjectIdPipe) id: string, @Body() input: CreateShareDto, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const share = await this.sharing.create(id, input, user);
    await this.audit.record({
      action: AuditAction.DOCUMENT_SHARED, actorId: user.id, resourceType: 'Document', resourceId: id,
      details: { sharedWithUserId: input.sharedWithUserId, permission: input.permission, expiresAt: input.expiresAt ?? null },
      ipAddress: request.ip,
    });
    return share;
  }

  @Patch(':shareId')
  update(@Param('shareId', ParseObjectIdPipe) id: string, @Body() input: UpdateShareDto, @CurrentUser() user: AuthUser) { return this.sharing.update(id, input, user); }

  @Delete(':shareId')
  @HttpCode(204)
  async remove(@Param('shareId', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) { await this.sharing.remove(id, user); }
}
