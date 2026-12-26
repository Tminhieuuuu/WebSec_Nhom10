import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import type { Response } from 'express';
import { AuditService } from './audit.service.js';
import { AuditAction } from './audit-log.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';
import type { AuthUser } from './auth-user.type.js';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';
import { CreateDocumentDto, DocumentQueryDto, UpdateDocumentDto } from './document.dto.js';
import { DocumentsService } from './documents.service.js';
import { FileStorageService } from './file-storage.service.js';
import { uploadOptions } from './upload.config.js';

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly files: FileStorageService,
    private readonly audit: AuditService,
  ) {}
  @Get() list(@Query() query: DocumentQueryDto, @CurrentUser() user: AuthUser) {
    return this.documents.list(query, user);
  }
  @Get(':id/download')
  async download(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const item = await this.documents.getAuthorized(id, user, 'DOWNLOAD');
    const stream = item.file && (await this.files.open(item.id, item.file));
    if (!item.file || !stream) throw new BadRequestException('Document file is not available');
    await this.audit.record({
      action: AuditAction.DOCUMENT_DOWNLOADED,
      actorId: user.id,
      resourceType: 'Document',
      resourceId: id,
      ipAddress: request.ip,
    });
    response.setHeader('Content-Type', item.file.mimeType);
    response.setHeader('Content-Length', String(item.file.size));
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(item.file.originalName)}`,
    );
    return stream;
  }
  @Get(':id') get(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.documents.getAuthorized(id, user, 'READ');
  }
  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', uploadOptions))
  async create(
    @Body() input: CreateDocumentDto,
    @UploadedFile() upload: Express.Multer.File | undefined,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    if (!upload) throw new BadRequestException('A document file is required');
    const file = await this.files.finalize(upload, user.id);
    const item = await this.files.persist(file, upload.buffer, () =>
      this.documents.create(input, user, file),
    );
    await this.audit.record({
      action: AuditAction.DOCUMENT_CREATED,
      actorId: user.id,
      resourceType: 'Document',
      resourceId: item.id,
      details: { classification: item.classification, mimeType: file.mimeType, size: file.size },
      ipAddress: request.ip,
    });
    return item;
  }
  @Patch(':id') async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() input: UpdateDocumentDto,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    const item = await this.documents.update(id, input, user);
    await this.audit.record({
      action: AuditAction.DOCUMENT_UPDATED,
      actorId: user.id,
      resourceType: 'Document',
      resourceId: id,
      details: {
        fields: Object.keys(input).filter((key) => input[key as keyof UpdateDocumentDto] !== undefined),
      },
      ipAddress: request.ip,
    });
    return item;
  }
  @Delete(':id') @HttpCode(204) async remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    await this.documents.remove(id, user);
    await this.audit.record({
      action: AuditAction.DOCUMENT_DELETED,
      actorId: user.id,
      resourceType: 'Document',
      resourceId: id,
      ipAddress: request.ip,
    });
  }
}
