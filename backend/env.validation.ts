import { plainToInstance, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, validateSync } from 'class-validator';

class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV = 'development';

  @IsInt()
  @Min(1)
  @Type(() => Number)
  PORT = 3001;

  @IsInt() @Min(1) @Max(65535) @Type(() => Number) DB_PORT = 3306;
  @IsString() @IsNotEmpty() DB_USER?: string;
  @IsString() @IsNotEmpty() DB_PASSWORD?: string;
  @IsString() @IsNotEmpty() DB_NAME?: string;
  @IsString() @IsNotEmpty() JWT_ACCESS_SECRET!: string;
  @IsString() @IsNotEmpty() JWT_REFRESH_SECRET!: string;
  @IsInt() @Min(60) @Type(() => Number) JWT_ACCESS_TTL_SECONDS = 900;
  @IsInt() @Min(1) @Type(() => Number) REFRESH_TOKEN_TTL_DAYS = 7;
  @IsOptional() @IsIn(['true', 'false']) COOKIE_SECURE?: string;
  @IsString() @IsNotEmpty() CORS_ORIGINS = 'http://127.0.0.1:5173';
  @IsInt() @Min(1) @Max(10_485_760) @Type(() => Number) MAX_FILE_SIZE_BYTES = 10_485_760;
  @IsInt() @Min(0) @Type(() => Number) TRUST_PROXY_HOPS = 0;
}

export function validateEnvironment(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, { enableImplicitConversion: true });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length) throw new Error('Invalid environment settings: ' + errors.map(e => e.property).join(', '));
  if (validated.JWT_ACCESS_SECRET === validated.JWT_REFRESH_SECRET ||
      [validated.JWT_ACCESS_SECRET, validated.JWT_REFRESH_SECRET].some(key => key.length < 32)) {
    throw new Error('Use two distinct JWT secrets of at least 32 characters each');
  }
  return validated;
}
