import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { AuthUser } from './auth-user.type.js';
import { MariaDatabase } from './database.js';
import { Document, DocumentClassification, type DocumentDocument, DocumentStatus } from './document.schema.js';
import { DocumentShare, type DocumentShareDocument } from './document-share.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import { SecurityEventType } from './security-event.schema.js';
import type { CreateShareDto, ShareQueryDto, UpdateShareDto } from './share.dto.js';
import { Role, User, type UserDocument, UserStatus } from './user.schema.js';
import { UsersService } from './users.service.js';

@Injectable()
export class SharingService {
  constructor(
    @InjectModel(DocumentShare.name) private readonly shares: Model<DocumentShareDocument>,
    @InjectModel(Document.name) private readonly documents: Model<DocumentDocument>,
    @InjectModel(User.name) private readonly directory: Model<UserDocument>,
    private readonly users: UsersService,
    private readonly events: SecurityEventsService,
    private readonly db: MariaDatabase,
  ) {}

  recipients(excludeUserId: string) {
    return this.directory.find({ _id: { $ne: excludeUserId }, status: UserStatus.ACTIVE })
      .select('name email role departmentId').sort({ name: 1 }).limit(200).exec();
  }

  // Sharing permissions on their own never grant permission to re-share.
  private async manageableDocument(documentId: string, actor: AuthUser) {
    const doc = await this.documents.findOne({ _id: documentId, status: { $ne: DocumentStatus.DELETED } })
      .select('ownerId departmentId classification').exec();
    if (!doc) throw new NotFoundException('Document not found');
    const manager = actor.role === Role.MANAGER && actor.departmentId &&
      String(doc.departmentId) === actor.departmentId && doc.classification !== DocumentClassification.RESTRICTED;
    if (actor.role !== Role.ADMIN && String(doc.ownerId) !== actor.id && !manager) {
      await this.events.record({
        type: SecurityEventType.ACCESS_DENIED, severity: 'HIGH', userId: actor.id, resourceType: 'Document',
        resourceId: documentId, reason: 'Object-level authorization failed for MANAGE_SHARES',
      });
      throw new ForbiddenException('You do not have permission to manage this document');
    }
    return doc;
  }

  async create(documentId: string, input: CreateShareDto, actor: AuthUser) {
    const document = await this.manageableDocument(documentId, actor);
    if (String(document.ownerId) === input.sharedWithUserId) {
      throw new ConflictException('A document owner already has full access');
    }
    this.assertFutureExpiry(input.expiresAt);
    return this.db.transaction(async () => {
      // Serialize grants for one document, including concurrent first grants for a recipient.
      const [current] = await this.db.read(
        'SELECT _id FROM documents WHERE _id=? AND status<>? FOR UPDATE', [documentId, DocumentStatus.DELETED],
      );
      if (!current) throw new NotFoundException('Document not found');
      await this.manageableDocument(documentId, actor);
      if (!await this.users.findActiveById(input.sharedWithUserId)) {
        throw new BadRequestException('Share recipient is not an active user');
      }
      return this.shares.findOneAndUpdate(
        { documentId, sharedWithUserId: input.sharedWithUserId },
        { $set: { permission: input.permission, expiresAt: input.expiresAt ?? null, sharedBy: actor.id } },
        { returnDocument: 'after', upsert: true, runValidators: true },
      ).exec();
    });
  }

  async listForDocument(documentId: string, actor: AuthUser) {
    await this.manageableDocument(documentId, actor);
    return this.shares.find({ documentId }).populate('sharedWithUserId', 'name email role status')
      .sort({ createdAt: -1 }).exec();
  }

  private async manageableShare(shareId: string, actor: AuthUser) {
    const share = await this.shares.findById(shareId).exec();
    if (!share) throw new NotFoundException('Share not found');
    await this.manageableDocument(String(share.documentId), actor);
    return share;
  }

  async update(shareId: string, input: UpdateShareDto, actor: AuthUser) {
    await this.manageableShare(shareId, actor);
    this.assertFutureExpiry(input.expiresAt);
    const update: Record<string, unknown> = {};
    if (input.permission !== undefined) update.permission = input.permission;
    if (input.expiresAt !== undefined) update.expiresAt = input.expiresAt;
    if (!Object.keys(update).length) throw new BadRequestException('Supply permission or expiresAt');
    const share = await this.shares.findByIdAndUpdate(shareId, { $set: update },
      { returnDocument: 'after', runValidators: true }).exec();
    if (!share) throw new NotFoundException('Share not found');
    return share;
  }

  async remove(shareId: string, actor: AuthUser) {
    await this.manageableShare(shareId, actor);
    const result = await this.shares.deleteOne({ _id: shareId });
    if (!result.deletedCount) throw new NotFoundException('Share not found');
  }

  async received({ page, limit }: ShareQueryDto, user: AuthUser) {
    // Count and page the recipient's visible documents in the same snapshot.
    return this.db.transaction(async () => {
      const from = ' FROM documentshares s JOIN documents d ON d._id=s.documentId' +
        ' WHERE s.sharedWithUserId=? AND d.status<>? AND (s.expiresAt IS NULL OR s.expiresAt>?)';
      const params = [user.id, DocumentStatus.DELETED, new Date()];
      const [count] = await this.db.read('SELECT COUNT(*) AS total' + from, params);
      const total = Number(count.total);
      const rows = await this.db.read('SELECT s._id' + from + ' ORDER BY s.createdAt DESC, s._id ASC LIMIT ? OFFSET ?',
        [...params, limit, (page - 1) * limit]);
      const items = await this.shares.find({ _id: { $in: rows.map(row => String(row._id)) }, sharedWithUserId: user.id })
        .populate('documentId', 'title description ownerId departmentId folderId classification status file createdAt updatedAt')
        .sort({ createdAt: -1 }).exec();
      return { items, page, limit, total, pages: Math.ceil(total / limit) };
    });
  }

  private assertFutureExpiry(expiresAt?: Date | null) {
    if (expiresAt && expiresAt.getTime() <= Date.now()) throw new BadRequestException('expiresAt must be in the future');
  }
}
