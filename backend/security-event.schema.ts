import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum SecurityEventType {
  LOGIN_FAILED = 'LOGIN_FAILED',
  INVALID_TOKEN = 'INVALID_TOKEN',
  ACCESS_DENIED = 'ACCESS_DENIED',
  PRIVILEGE_VIOLATION = 'PRIVILEGE_VIOLATION',
  RATE_LIMIT_BLOCKED = 'RATE_LIMIT_BLOCKED',
  INVALID_INPUT = 'INVALID_INPUT',
  FILE_UPLOAD_BLOCKED = 'FILE_UPLOAD_BLOCKED',
}

@Schema({ timestamps: { createdAt: true, updatedAt: false }, versionKey: false })
export class SecurityEvent {
  @Prop({ required: true, type: String, enum: Object.values(SecurityEventType), index: true })
  type!: SecurityEventType;

  @Prop({ required: true, type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], index: true })
  severity!: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', default: null })
  userId!: Types.ObjectId | null;

  @Prop() ipAddress?: string;
  @Prop() userAgent?: string;
  @Prop() method?: string;
  @Prop() endpoint?: string;
  @Prop({ maxlength: 300 }) reason?: string;
  @Prop({ maxlength: 50 }) resourceType?: string;
  @Prop({ maxlength: 80 }) resourceId?: string;
  @Prop({ required: true, default: 'BLOCKED' }) status!: string;
  createdAt!: Date;
}

export type SecurityEventDocument = HydratedDocument<SecurityEvent>;
export const SecurityEventSchema = SchemaFactory.createForClass(SecurityEvent);
SecurityEventSchema.set('toJSON', { transform: (_doc, ret) => { const output = ret as unknown as Record<string, unknown>; output.id = String(output._id); delete output._id; return output; } });
SecurityEventSchema.index({ createdAt: -1 });
SecurityEventSchema.index({ type: 1, severity: 1, createdAt: -1 });
