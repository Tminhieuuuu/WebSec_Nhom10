import { Transform, Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsMongoId, IsOptional, ValidateIf, Max, Min } from 'class-validator';
import { SharePermission } from './document-share.schema.js';

export class CreateShareDto {
  @Transform(({ value }) => typeof value === 'string' ? value.toLowerCase() : value)
  @IsMongoId() sharedWithUserId!: string;
  @IsEnum(SharePermission) permission!: SharePermission;
  @IsOptional() @Type(() => Date) @IsDate() expiresAt?: Date | null;
}
export class UpdateShareDto {
  @ValidateIf((_, value) => value !== undefined) @IsEnum(SharePermission) permission?: SharePermission;
  @IsOptional() @Type(() => Date) @IsDate() expiresAt?: Date | null;
}
export class ShareQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
