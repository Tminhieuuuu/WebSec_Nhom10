import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtAccessStrategy } from './jwt-access.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './all-exceptions.filter.js';
import { AppController } from './app.controller.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { validateEnvironment } from './env.validation.js';
import { MariaModule } from './mariadb.module.js';
import { RefreshSession, RefreshSessionSchema } from './refresh-session.schema.js';
import { SecurityEvent, SecurityEventSchema } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';
import { SecurityThrottlerGuard } from './security-throttler.guard.js';
import { User, UserSchema } from './user.schema.js';
import { UsersService } from './users.service.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminSecurityController } from './admin-security.controller.js';
import { AdminAuditController } from './admin-audit.controller.js';
import { ActivityController } from './activity.controller.js';
import { AuditLog, AuditLogSchema } from './audit-log.schema.js';
import { AuditService } from './audit.service.js';
import { Department, DepartmentSchema } from './department.schema.js';
import { DepartmentsController } from './departments.controller.js';
import { DepartmentsService } from './departments.service.js';
import { RolesGuard } from './roles.guard.js';
import { Document, DocumentSchema } from './document.schema.js';
import { DocumentShare, DocumentShareSchema } from './document-share.schema.js';
import { DocumentsController } from './documents.controller.js';
import { DocumentsService } from './documents.service.js';
import { FileStorageService } from './file-storage.service.js';
import { Folder, FolderSchema } from './folder.schema.js';
import { FoldersController } from './folders.controller.js';
import { FoldersService } from './folders.service.js';
import { SharingController } from './sharing.controller.js';
import { SharingService } from './sharing.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnvironment,
    }),
    MariaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    MongooseModule.forFeature([
      { name: Folder.name, schema: FolderSchema },
      { name: Document.name, schema: DocumentSchema },
      { name: DocumentShare.name, schema: DocumentShareSchema },
      { name: Department.name, schema: DepartmentSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: User.name, schema: UserSchema },
      { name: RefreshSession.name, schema: RefreshSessionSchema },
      { name: SecurityEvent.name, schema: SecurityEventSchema },
    ]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      }),
    }),
    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: 100 },
      { name: 'auth', ttl: 60_000, limit: 10 },
    ]),
  ],
  controllers: [
    AppController, AuthController, FoldersController, DocumentsController, SharingController,
    AdminUsersController, AdminSecurityController,
    AdminAuditController, ActivityController, DepartmentsController,
  ],
  providers: [
    AuditService, DepartmentsService, RolesGuard,
    FoldersService, DocumentsService, FileStorageService, SharingService,
    AuthService, UsersService, SecurityEventsService, JwtAccessStrategy, JwtAuthGuard,
    { provide: APP_GUARD, useClass: SecurityThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
