import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum DocumentClassification { INTERNAL = 'INTERNAL', CONFIDENTIAL = 'CONFIDENTIAL', RESTRICTED = 'RESTRICTED' }
export enum DocumentStatus { DRAFT = 'DRAFT', ACTIVE = 'ACTIVE', DELETED = 'DELETED' }

@Schema({ timestamps: true, versionKey: false })
export class Document {
  @Prop({ required: true, trim: true, maxlength: 180 }) title!: string;
  @Prop({ trim: true, maxlength: 2000, default: '' }) description!: string;
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'User', index: true }) ownerId!: Types.ObjectId;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Department', default: null, index: true }) departmentId!: Types.ObjectId | null;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null, index: true }) folderId!: Types.ObjectId | null;
  @Prop({ type: String, enum: Object.values(DocumentClassification), default: DocumentClassification.INTERNAL, index: true }) classification!: DocumentClassification;
  @Prop({ type: String, enum: Object.values(DocumentStatus), default: DocumentStatus.DRAFT, index: true }) status!: DocumentStatus;
  @Prop({ type: Object, default: null }) file!: { storageName: string; originalName: string; mimeType: string; extension: string; size: number; sha256: string } | null;
  createdAt!: Date; updatedAt!: Date;
}
export type DocumentDocument = HydratedDocument<Document>;
export const DocumentSchema = SchemaFactory.createForClass(Document);
DocumentSchema.set('toJSON', { transform: (_doc, ret) => { const output = ret as unknown as Record<string, unknown>; output.id = String(output._id); delete output._id; return output; } });
DocumentSchema.index({ title: 'text', description: 'text' });
DocumentSchema.index({ ownerId: 1, status: 1, createdAt: -1 });
DocumentSchema.index({ departmentId: 1, status: 1, createdAt: -1 });
DocumentSchema.index({ folderId: 1, status: 1, createdAt: -1 });
