import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MariaDatabase } from './database.js';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { AuthUser } from './auth-user.type.js';
import { Document, DocumentDocument, DocumentStatus } from './document.schema.js';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import { Role } from './user.schema.js';
import { CreateFolderDto, UpdateFolderDto } from './folder.dto.js';
import { Folder, FolderDocument } from './folder.schema.js';

@Injectable()
export class FoldersService {
  constructor(
    @InjectModel(Folder.name) private readonly folders: Model<FolderDocument>,
    @InjectModel(Document.name) private readonly documents: Model<DocumentDocument>,
    private readonly events: SecurityEventsService,
    private readonly db: MariaDatabase,
  ) {}

  list(user: AuthUser) {
    return this.folders
      .find(user.role === Role.ADMIN ? {} : { ownerId: user.id })
      .sort({ name: 1 })
      .exec();
  }

  async getAuthorized(id: string, user: AuthUser) {
    const folder = await this.folders.findById(id).exec();
    if (!folder) throw new NotFoundException('Folder not found');
    if (user.role !== Role.ADMIN && String(folder.ownerId) !== user.id) {
      await this.events.record({
        type: SecurityEventType.ACCESS_DENIED,
        severity: 'HIGH',
        userId: user.id,
        resourceId: id,
        reason: 'Attempted access to a folder owned by another user',
      });
      throw new ForbiddenException('You do not have access to this folder');
    }
    return folder;
  }

  private async change<T>(ownerId: string, work: () => Promise<T>) {
    // Serialize changes for one owner so concurrent moves cannot introduce a cycle.
    try {
      return await this.db.transaction(async () => {
        await this.db.read('SELECT _id FROM users WHERE _id = ? FOR UPDATE', [ownerId]);
        return work();
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('A folder with this name already exists here');
      }
      throw error;
    }
  }

  create(input: CreateFolderDto, user: AuthUser) {
    return this.change(user.id, async () => {
      await this.assertParent(input.parentId, user.id);
      return this.folders.create({
        name: input.name,
        parentId: input.parentId ?? null,
        ownerId: user.id,
        departmentId: user.departmentId,
      });
    });
  }

  async update(id: string, input: UpdateFolderDto, user: AuthUser) {
    const folder = await this.getAuthorized(id, user);
    if (input.name === undefined && input.parentId === undefined) {
      throw new BadRequestException('Supply a name or parentId');
    }
    const owner = String(folder.ownerId);
    return this.change(owner, async () => {
      await this.assertParent(input.parentId, owner, id);
      const updated = await this.folders
        .findByIdAndUpdate(id, { $set: input }, { returnDocument: 'after', runValidators: true })
        .exec();
      if (!updated) throw new NotFoundException('Folder not found');
      return updated;
    });
  }

  async remove(id: string, user: AuthUser) {
    const folder = await this.getAuthorized(id, user);
    await this.change(String(folder.ownerId), async () => {
      const children = await this.folders.countDocuments({ parentId: id });
      const documents = await this.documents.countDocuments({
        folderId: id,
        status: { $ne: DocumentStatus.DELETED },
      });
      if (children || documents)
        throw new ConflictException('Folder must be empty before it can be deleted');
      const result = await this.folders.deleteOne({ _id: id });
      if (!result.deletedCount) throw new NotFoundException('Folder not found');
    });
  }

  private async assertParent(
    parentId: string | null | undefined,
    ownerId: string,
    movingFolderId?: string,
  ) {
    if (!parentId) return;
    const visited = new Set<string>();
    let currentId: string | null = parentId;
    while (currentId) {
      if (currentId === movingFolderId || visited.has(currentId))
        throw new ConflictException('A folder cannot be moved into itself or one of its descendants');
      visited.add(currentId);
      const parent = await this.folders.findOne({ _id: currentId, ownerId }).exec();
      if (!parent)
        throw new ForbiddenException('Parent folder is not available in this ownership scope');
      currentId = parent.parentId ? String(parent.parentId) : null;
    }
  }
}
