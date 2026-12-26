import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { AuthUser } from './auth-user.type.js';
import { Folder, FolderDocument } from './folder.schema.js';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import { DocumentShare, DocumentShareDocument, SharePermission } from './document-share.schema.js';
import { Role } from './user.schema.js';
import { CreateDocumentDto, DocumentQueryDto, UpdateDocumentDto } from './document.dto.js';
import {
  Document,
  DocumentClassification,
  DocumentDocument,
  DocumentStatus,
} from './document.schema.js';

export type DocumentAction = 'READ' | 'DOWNLOAD' | 'EDIT' | 'DELETE' | 'MANAGE_SHARES';

@Injectable()
export class DocumentsService {
  constructor(
    @InjectModel(Document.name) private readonly documents: Model<DocumentDocument>,
    @InjectModel(Folder.name) private readonly folders: Model<FolderDocument>,
    @InjectModel(DocumentShare.name) private readonly shares: Model<DocumentShareDocument>,
    private readonly events: SecurityEventsService,
  ) {}

  async list(query: DocumentQueryDto, user: AuthUser) {
    const conditions: Record<string, unknown>[] = [
      { status: { $ne: DocumentStatus.DELETED } },
      await this.scopeFilter(user),
    ];
    if (query.classification) conditions.push({ classification: query.classification });
    if (query.folderId) conditions.push({ folderId: query.folderId });
    if (query.departmentId) conditions.push({ departmentId: query.departmentId });
    if (query.search) {
      const value = escapeRegex(query.search);
      conditions.push({
        $or: [
          { title: { $regex: value, $options: 'i' } },
          { description: { $regex: value, $options: 'i' } },
        ],
      });
    }
    const filter = { $and: conditions };
    const skip = (query.page - 1) * query.limit;
    const sort = { [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1 } as Record<string, 1 | -1>;
    const [items, total] = await Promise.all([
      this.documents.find(filter).sort(sort).skip(skip).limit(query.limit).exec(),
      this.documents.countDocuments(filter),
    ]);
    return { items, page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) };
  }

  async create(input: CreateDocumentDto, user: AuthUser, file: Document['file'] = null) {
    await this.assertFolder(input.folderId, user.id);
    return this.documents.create({
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      folderId: input.folderId ?? null,
      classification: input.classification ?? DocumentClassification.INTERNAL,
      ownerId: user.id,
      departmentId: user.departmentId,
      file,
      status: file ? DocumentStatus.ACTIVE : DocumentStatus.DRAFT,
    });
  }

  async getAuthorized(id: string, user: AuthUser, action: DocumentAction) {
    const document = await this.documents
      .findOne({ _id: id, status: { $ne: DocumentStatus.DELETED } })
      .exec();
    if (!document) throw new NotFoundException('Document not found');
    const owner = String(document.ownerId) === user.id;
    const share =
      !owner && user.role !== Role.ADMIN && action !== 'DELETE' && action !== 'MANAGE_SHARES'
        ? await this.shares
            .findOne({
              documentId: id,
              sharedWithUserId: user.id,
              $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
            })
            .exec()
        : null;
    const shareAllowed = Boolean(
      share &&
      (action === 'READ' ||
        (action === 'DOWNLOAD' &&
          [SharePermission.DOWNLOAD, SharePermission.EDIT].includes(share.permission)) ||
        (action === 'EDIT' && share.permission === SharePermission.EDIT)),
    );
    const managerScope =
      user.role === Role.MANAGER &&
      Boolean(user.departmentId) &&
      String(document.departmentId) === user.departmentId &&
      document.classification !== DocumentClassification.RESTRICTED;
    if (user.role !== Role.ADMIN && !owner && !managerScope && !shareAllowed) {
      await this.events.record({
        type: SecurityEventType.ACCESS_DENIED,
        severity: 'HIGH',
        userId: user.id,
        resourceType: 'Document',
        resourceId: id,
        reason: `Object-level authorization failed for ${action}`,
      });
      throw new ForbiddenException('You do not have permission to access this document');
    }
    return document;
  }

  async update(id: string, input: UpdateDocumentDto, user: AuthUser) {
    const document = await this.getAuthorized(id, user, 'EDIT');
    if (input.folderId !== undefined) {
      const ownsDocument = String(document.ownerId) === user.id;
      if (user.role !== Role.ADMIN && !ownsDocument) {
        await this.events.record({
          type: SecurityEventType.ACCESS_DENIED,
          severity: 'HIGH',
          userId: user.id,
          resourceType: 'Document',
          resourceId: id,
          reason: 'Only the owner or an administrator can move a document between folders',
        });
        throw new ForbiddenException('Only the owner or an administrator can move this document');
      }
      await this.assertFolder(input.folderId, String(document.ownerId));
    }
    const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
    if (Object.keys(changes).length === 0)
      throw new BadRequestException('Provide at least one document field');
    const updated = await this.documents
      .findOneAndUpdate(
        { _id: id, status: { $ne: DocumentStatus.DELETED } },
        { $set: changes },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
    if (!updated) throw new NotFoundException('Document not found');
    return updated;
  }

  async remove(id: string, user: AuthUser) {
    await this.getAuthorized(id, user, 'DELETE');
    const result = await this.documents.updateOne(
      { _id: id, status: { $ne: DocumentStatus.DELETED } },
      { $set: { status: DocumentStatus.DELETED } },
    );
    if (!result.matchedCount) throw new NotFoundException('Document not found');
  }

  private async scopeFilter(user: AuthUser) {
    if (user.role === Role.ADMIN) return {};
    const sharedIds = await this.shares
      .find({
        sharedWithUserId: user.id,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
      .distinct('documentId')
      .exec();
    if (user.role === Role.MANAGER && user.departmentId)
      return {
        $or: [
          { ownerId: user.id },
          {
            departmentId: user.departmentId,
            classification: { $ne: DocumentClassification.RESTRICTED },
          },
          { _id: { $in: sharedIds } },
        ],
      };
    return { $or: [{ ownerId: user.id }, { _id: { $in: sharedIds } }] };
  }

  private async assertFolder(folderId: string | null | undefined, ownerId: string) {
    if (!folderId) return;
    if (!(await this.folders.exists({ _id: folderId, ownerId })))
      throw new ForbiddenException('Folder is not available in this ownership scope');
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
