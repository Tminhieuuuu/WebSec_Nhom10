import { Transform, Type, type TransformFnParams } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { DocumentClassification } from './document.schema.js';

function text({ obj, key }: TransformFnParams) {
  const value: unknown = obj[key];
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateDocumentDto {
  @Transform(text) @IsString() @MinLength(1) @MaxLength(180) title!: string;
  @ValidateIf((_, value) => value !== undefined)
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;
  @Transform(({ obj, key }) => (obj[key] === '' ? undefined : obj[key]))
  @IsOptional()
  @IsMongoId()
  folderId?: string | null;
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(DocumentClassification)
  classification?: DocumentClassification;
}
export class UpdateDocumentDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(text)
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title?: string;
  @ValidateIf((_, value) => value !== undefined)
  @Transform(text)
  @IsString()
  @MaxLength(2000)
  description?: string;
  @Transform(({ obj, key }) => (obj[key] === '' ? undefined : obj[key]))
  @IsOptional()
  @IsMongoId()
  folderId?: string | null;
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(DocumentClassification)
  classification?: DocumentClassification;
}
export class DocumentQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
  page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(DocumentClassification)
  classification?: DocumentClassification;
  @Transform(({ obj, key }) => (obj[key] === '' ? undefined : obj[key]))
  @IsOptional()
  @IsMongoId()
  folderId?: string;
  @IsOptional() @IsMongoId() departmentId?: string;
  @IsOptional() @IsIn(['createdAt', 'updatedAt', 'title']) sortBy: 'createdAt' | 'updatedAt' | 'title' =
    'createdAt';
  @IsOptional() @IsIn(['asc', 'desc']) sortOrder: 'asc' | 'desc' = 'desc';
}
