import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './user.schema.js';
import {
  AuditAction,
  AuditLog,
  AuditLogDocument,
} from './audit-log.schema.js';
import { AuditQueryDto } from './audit-query.dto.js';

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditLog.name) private readonly logs: Model<AuditLogDocument>,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {}
  async record(input: {
    action: AuditAction;
    actorId: string;
    resourceType: string;
    resourceId: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
  }) {
    try {
      await this.logs.create(input);
      return true;
    } catch (error) {
      console.error('Failed to persist audit log', error);
      return false;
    }
  }
  async list(query: AuditQueryDto) {
    const filter = await this.buildFilter(query);
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.logs
        .find(filter)
        .populate('actorId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      this.logs.countDocuments(filter),
    ]);
    return {
      items,
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    };
  }
  async listForActor(query: AuditQueryDto, actorId: string) {
    const filter = await this.buildFilter(query, actorId);
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.logs
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .exec(),
      this.logs.countDocuments(filter),
    ]);
    return {
      items,
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    };
  }

  private async buildFilter(query: AuditQueryDto, actorId?: string) {
    const filter: Record<string, unknown> = actorId ? { actorId } : {};
    if (query.action) filter.action = query.action;
    if (query.resourceType) filter.resourceType = query.resourceType;
    if (query.from || query.to)
      filter.createdAt = {
        ...(query.from ? { $gte: query.from } : {}),
        ...(query.to ? { $lte: query.to } : {}),
      };
    const search = query.search?.trim();
    if (search) {
      const regex = { $regex: escapeRegex(search), $options: 'i' };
      const matchingActorIds = await this.users
        .find({ $or: [{ name: regex }, { email: regex }] })
        .distinct('_id')
        .exec();
      filter.$or = [
        { action: regex },
        { resourceType: regex },
        { resourceId: regex },
        { actorId: { $in: matchingActorIds } },
      ];
    }
    return filter;
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
