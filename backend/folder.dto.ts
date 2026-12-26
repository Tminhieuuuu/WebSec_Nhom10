import { Transform, type TransformFnParams } from 'class-transformer';
import { IsMongoId, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';

// Keep the original JSON type despite the global implicit conversion option.
function trimName({ obj, key }: TransformFnParams) {
  const value: unknown = obj[key];
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeParent({ obj, key }: TransformFnParams) {
  const value: unknown = obj[key];
  return typeof value === 'string' ? value.toLowerCase() : value;
}

export class CreateFolderDto {
  @Transform(trimName)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @Transform(normalizeParent)
  @IsOptional()
  @IsMongoId()
  parentId?: string | null;
}

export class UpdateFolderDto {
  @Transform(trimName)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @Transform(normalizeParent)
  @IsOptional()
  @IsMongoId()
  parentId?: string | null;
}
