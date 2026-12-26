import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ timestamps: true, versionKey: false })
export class Folder {
  @Prop({ required: true, trim: true, maxlength: 120 }) name!: string;
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'User', index: true })
  ownerId!: Types.ObjectId;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Department', default: null, index: true })
  departmentId!: Types.ObjectId | null;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null, index: true })
  parentId!: Types.ObjectId | null;
  createdAt!: Date;
  updatedAt!: Date;
}
export type FolderDocument = HydratedDocument<Folder>;
export const FolderSchema = SchemaFactory.createForClass(Folder);
FolderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    const output = ret as unknown as Record<string, unknown>;
    output.id = String(output._id);
    delete output._id;
    return output;
  },
});
FolderSchema.index({ ownerId: 1, parentId: 1, name: 1 }, { unique: true });
