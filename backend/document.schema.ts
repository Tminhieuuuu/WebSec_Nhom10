import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum DocumentStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  DELETED = 'DELETED',
}

// Only the folder reference and deletion state are needed for the empty-folder check.
@Schema({ versionKey: false })
export class Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null })
  folderId!: Types.ObjectId | null;
  @Prop({ type: String, enum: Object.values(DocumentStatus) })
  status!: DocumentStatus;
}
export type DocumentDocument = HydratedDocument<Document>;
export const DocumentSchema = SchemaFactory.createForClass(Document);
