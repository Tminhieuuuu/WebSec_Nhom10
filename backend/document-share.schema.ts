import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum SharePermission { VIEW = 'VIEW', DOWNLOAD = 'DOWNLOAD', EDIT = 'EDIT' }

@Schema({ timestamps: { createdAt: true, updatedAt: true }, versionKey: false })
export class DocumentShare {
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'Document', index: true }) documentId!: Types.ObjectId;
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'User', index: true }) sharedWithUserId!: Types.ObjectId;
  @Prop({ required: true, type: String, enum: Object.values(SharePermission) }) permission!: SharePermission;
  @Prop({ type: Date, default: null, index: { expires: 0 } }) expiresAt!: Date | null;
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'User' }) sharedBy!: Types.ObjectId;
  createdAt!: Date; updatedAt!: Date;
}
export type DocumentShareDocument = HydratedDocument<DocumentShare>;
export const DocumentShareSchema = SchemaFactory.createForClass(DocumentShare);
DocumentShareSchema.set('toJSON', { transform: (_doc, ret) => { const output = ret as unknown as Record<string, unknown>; output.id = String(output._id); delete output._id; return output; } });
DocumentShareSchema.index({ documentId: 1, sharedWithUserId: 1 }, { unique: true });
DocumentShareSchema.index({ sharedWithUserId: 1, expiresAt: 1, createdAt: -1 });
