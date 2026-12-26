import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SecurityEvent, SecurityEventDocument, SecurityEventType } from './security-event.schema.js';
import { SecurityEventQueryDto } from './security-event-query.dto.js';

@Injectable()
export class SecurityEventsService {
  constructor(
    @InjectModel(SecurityEvent.name)
    private readonly events: Model<SecurityEventDocument>,
  ) {}

  async record(input: {
    type: SecurityEventType;
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    userId?: string;
    ipAddress?: string;
    userAgent?: string;
    method?: string;
    endpoint?: string;
    reason?: string;
    resourceType?: string;
    resourceId?: string;
  }) {
    try {
      await this.events.create({
        ...input,
        userId: input.userId && Types.ObjectId.isValid(input.userId) ? input.userId : null,
      });
    } catch (error) {
      console.error('Failed to persist security event', error);
    }
  }

  async list(query: SecurityEventQueryDto) {
    const filter = this.buildFilter(query);
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.events.find(filter).populate('userId', 'name email role').sort({ createdAt: -1 }).skip(skip).limit(query.limit).exec(),
      this.events.countDocuments(filter),
    ]);
    return { items, page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) };
  }

  async summary(query: SecurityEventQueryDto) {
    const filter = this.buildFilter({ from: query.from, to: query.to });
    const [total, failedLogins, blockedRequests, accessDenied, blockedUploads, bySeverity, byType, overTime] = await Promise.all([
      this.events.countDocuments(filter),
      this.events.countDocuments({ ...filter, type: SecurityEventType.LOGIN_FAILED }),
      this.events.countDocuments({ ...filter, type: SecurityEventType.RATE_LIMIT_BLOCKED }),
      this.events.countDocuments({ ...filter, type: { $in: [SecurityEventType.ACCESS_DENIED, SecurityEventType.PRIVILEGE_VIOLATION] } }),
      this.events.countDocuments({ ...filter, type: SecurityEventType.FILE_UPLOAD_BLOCKED }),
      this.events.aggregate([{ $match: filter }, { $group: { _id: '$severity', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      this.events.aggregate([{ $match: filter }, { $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      this.events.aggregate([{ $match: filter }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    ]);
    return { cards: { total, failedLogins, blockedRequests, accessDenied, blockedUploads }, bySeverity, byType, overTime };
  }

  private buildFilter(query: Pick<SecurityEventQueryDto, 'type' | 'severity' | 'from' | 'to'>) {
    const filter: Record<string, unknown> = {};
    if (query.type) filter.type = query.type;
    if (query.severity) filter.severity = query.severity;
    if (query.from || query.to) filter.createdAt = { ...(query.from ? { $gte: query.from } : {}), ...(query.to ? { $lte: query.to } : {}) };
    return filter;
  }
}
