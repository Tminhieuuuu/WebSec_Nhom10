import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuditAction, AuditLog, AuditLogDocument } from './audit-log.schema.js';

@Injectable()
export class AuditService {
  constructor(@InjectModel(AuditLog.name) private readonly logs: Model<AuditLogDocument>) {}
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
}
