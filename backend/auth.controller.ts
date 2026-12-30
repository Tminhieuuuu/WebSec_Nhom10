import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CurrentUser } from './current-user.decorator.js';
import type { AuthUser } from './auth-user.type.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const REFRESH_COOKIE = 'securedocs_refresh';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  async register(
    @Body() input: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.register(input, this.context(request));
    this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _secret, ...safeResult } = result;
    return safeResult;
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() input: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(input, this.context(request));
    this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _secret, ...safeResult } = result;
    return safeResult;
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = request.cookies?.[REFRESH_COOKIE] as string | undefined;
    const result = await this.auth.refresh(token ?? '', this.context(request));
    this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _secret, ...safeResult } = result;
    return safeResult;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = request.cookies?.[REFRESH_COOKIE] as string | undefined;
    await this.auth.logout(token);
    response.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return { user };
  }

  private setRefreshCookie(response: Response, token: string) {
    const days = this.config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS');
    response.cookie(REFRESH_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: days * 86_400_000,
    });
  }

  private cookieOptions() {
    const configuredSecure = this.config.get<string>('COOKIE_SECURE');
    return {
      httpOnly: true,
      secure: configuredSecure === undefined
        ? this.config.get('NODE_ENV') === 'production'
        : configuredSecure === 'true',
      sameSite: 'strict' as const,
      path: '/api/auth',
    };
  }

  private context(request: Request) {
    return { ipAddress: request.ip, userAgent: request.get('user-agent') };
  }
}
