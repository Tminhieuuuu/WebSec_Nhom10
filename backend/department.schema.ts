import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export enum DepartmentStatus { ACTIVE = 'ACTIVE', ARCHIVED = 'ARCHIVED' }

@Schema({ timestamps: true, versionKey: false })
export class Department {
  @Prop({ required: true, trim: true, maxlength: 100, unique: true }) name!: string;
  @Prop({ required: true, trim: true, uppercase: true, maxlength: 20, unique: true }) code!: string;
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', default: null, index: true }) managerId!: Types.ObjectId | null;
  @Prop({ type: String, enum: Object.values(DepartmentStatus), default: DepartmentStatus.ACTIVE, index: true }) status!: DepartmentStatus;
  createdAt!: Date; updatedAt!: Date;
}
export type DepartmentDocument = HydratedDocument<Department>;
export const DepartmentSchema = SchemaFactory.createForClass(Department);
DepartmentSchema.set('toJSON', { transform: (_doc, ret) => { const output = ret as unknown as Record<string, unknown>; output.id = String(output._id); delete output._id; return output; } });
