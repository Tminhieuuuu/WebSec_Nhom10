import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

@Schema({ timestamps: true, versionKey: false })
export class RefreshSession {
  @Prop({ required: true, type: MongooseSchema.Types.ObjectId, ref: 'User', index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true, select: false })
  tokenHash!: string;

  @Prop({ required: true })
  sessionId!: string;

  @Prop({ maxlength: 300 })
  userAgent?: string;

  @Prop({ maxlength: 80 })
  ipAddress?: string;

  @Prop({ required: true, index: { expires: 0 } })
  expiresAt!: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export type RefreshSessionDocument = HydratedDocument<RefreshSession>;
export const RefreshSessionSchema = SchemaFactory.createForClass(RefreshSession);
RefreshSessionSchema.index({ userId: 1, createdAt: -1 });
