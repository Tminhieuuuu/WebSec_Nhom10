import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SecurityEvent, SecurityEventDocument, SecurityEventType } from './security-event.schema.js';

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
}
