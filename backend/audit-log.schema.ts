import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum AuditAction {
  DOCUMENT_CREATED = 'DOCUMENT_CREATED', DOCUMENT_UPDATED = 'DOCUMENT_UPDATED', DOCUMENT_DELETED = 'DOCUMENT_DELETED',
  DOCUMENT_SHARED = 'DOCUMENT_SHARED', DOCUMENT_DOWNLOADED = 'DOCUMENT_DOWNLOADED',
  USER_CREATED = 'USER_CREATED', USER_ROLE_CHANGED = 'USER_ROLE_CHANGED', USER_DISABLED = 'USER_DISABLED',
  DEPARTMENT_CREATED = 'DEPARTMENT_CREATED', DEPARTMENT_UPDATED = 'DEPARTMENT_UPDATED', DEPARTMENT_ARCHIVED = 'DEPARTMENT_ARCHIVED',
  FOLDER_CREATED = 'FOLDER_CREATED', FOLDER_UPDATED = 'FOLDER_UPDATED', FOLDER_DELETED = 'FOLDER_DELETED',
}

@Schema({ timestamps: { createdAt: true, updatedAt: false }, versionKey: false })
export class AuditLog {
  @Prop({ required: true, type: String, enum: Object.values(AuditAction), index: true }) action!: AuditAction;
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'User', index: true }) actorId!: Types.ObjectId;
  @Prop({ required: true, maxlength: 50 }) resourceType!: string;
  @Prop({ required: true, maxlength: 80 }) resourceId!: string;
  @Prop({ type: Object, default: {} }) details!: Record<string, unknown>;
  @Prop({ maxlength: 80 }) ipAddress?: string;
  createdAt!: Date;
}

export type AuditLogDocument = HydratedDocument<AuditLog>;
export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
AuditLogSchema.set('toJSON', { transform: (_doc, ret) => { const output = ret as unknown as Record<string, unknown>; output.id = String(output._id); delete output._id; return output; } });
AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });
