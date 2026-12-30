import { Transform } from 'class-transformer';
import { IsMongoId, IsOptional, IsString, Matches, ValidateIf, MaxLength, MinLength } from 'class-validator';

export class CreateDepartmentDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @IsString() @Matches(/^[A-Za-z0-9_-]+$/) @MaxLength(20) code!: string;
  @IsOptional() @IsMongoId() managerId?: string | null;
}
export class UpdateDepartmentDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @ValidateIf((_, value) => value !== undefined) @IsString() @Matches(/^[A-Za-z0-9_-]+$/) @MaxLength(20) code?: string;
  @IsOptional() @IsMongoId() managerId?: string | null;
}
