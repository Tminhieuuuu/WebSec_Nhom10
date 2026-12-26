import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import type { AuthUser } from './auth-user.type.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly events: SecurityEventsService) {}
  async catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const detail = isHttp ? exception.getResponse() : null;
    const message = typeof detail === 'object' && detail && 'message' in detail
      ? (detail as { message: string | string[] }).message
      : isHttp ? exception.message : 'An unexpected error occurred';

    if (!isHttp) console.error('Unhandled request error', exception);
    if (status === HttpStatus.BAD_REQUEST) await this.events.record({ type: SecurityEventType.INVALID_INPUT, severity: 'LOW', userId: request.user?.id, ipAddress: request.ip, userAgent: request.get('user-agent'), method: request.method, endpoint: request.originalUrl, reason: 'Request validation failed' });
    if (status === HttpStatus.PAYLOAD_TOO_LARGE) await this.events.record({ type: SecurityEventType.FILE_UPLOAD_BLOCKED, severity: 'HIGH', userId: request.user?.id, ipAddress: request.ip, userAgent: request.get('user-agent'), method: request.method, endpoint: request.originalUrl, resourceType: 'Document', reason: 'Upload exceeded the configured size limit' });
    response.status(status).json({
      statusCode: status,
      error: HttpStatus[status] ?? 'Error',
      message,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}
