import { Transform, Type } from 'class-transformer';
import { IsEmail, IsEnum, IsInt, IsMongoId, IsOptional, IsString, Matches, ValidateIf, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Role, UserStatus } from './user.schema.js';

export class CreateAdminUserDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MinLength(12) @MaxLength(128) @Matches(/[A-Z]/) @Matches(/[a-z]/) @Matches(/\d/) password!: string;
  @IsEnum(Role) role!: Role;
  @IsOptional() @IsMongoId() departmentId?: string | null;
}

export class UpdateAdminUserDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @ValidateIf((_, value) => value !== undefined) @IsEnum(Role) role?: Role;
  @IsOptional() @IsMongoId() departmentId?: string | null;
  @ValidateIf((_, value) => value !== undefined) @IsEnum(UserStatus) status?: UserStatus;
}

export class AdminUserQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsEnum(UserStatus) status?: UserStatus;
}
