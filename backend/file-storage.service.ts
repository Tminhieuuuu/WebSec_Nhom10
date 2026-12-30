import { createHash, randomUUID } from 'node:crypto';
import { basename, extname } from 'node:path';
import {
  Injectable,
  PayloadTooLargeException,
  StreamableFile,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fileTypeFromBuffer } from 'file-type';
import { MariaDatabase } from './database.js';
import type { Document } from './document.schema.js';
import { SecurityEventType } from './security-event.schema.js';
import { SecurityEventsService } from './security-events.service.js';

type FileInfo = NonNullable<Document['file']>;
const allowed = new Map([
  ['application/pdf', new Set(['pdf'])],
  ['image/png', new Set(['png'])],
  ['image/jpeg', new Set(['jpg', 'jpeg'])],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', new Set(['docx'])],
]);

@Injectable()
export class FileStorageService {
  private readonly maxSize: number;
  constructor(
    config: ConfigService,
    private readonly events: SecurityEventsService,
    private readonly database: MariaDatabase,
  ) {
    this.maxSize = config.getOrThrow<number>('MAX_FILE_SIZE_BYTES');
  }

  async persist<T extends { id: string }>(file: FileInfo, bytes: Buffer, create: () => Promise<T>) {
    return this.database.transaction(async () => {
      const item = await create();
      await this.database.saveFile(item.id, file, bytes);
      return item;
    });
  }

  async open(id: string, file: FileInfo) {
    const bytes = await this.database.loadFile(id, file);
    return bytes ? new StreamableFile(bytes) : null;
  }

  async finalize(file: Express.Multer.File, userId: string): Promise<FileInfo> {
    if (file.size > this.maxSize)
      throw new PayloadTooLargeException('File exceeds the configured upload limit');
    const detected = await fileTypeFromBuffer(file.buffer).catch(() => undefined);
    const clientExt = extname(file.originalname).slice(1).toLowerCase();
    const extensions = detected && allowed.get(detected.mime);
    if (
      !detected ||
      !extensions?.has(clientExt) ||
      !extensions.has(detected.ext) ||
      (file.mimetype !== 'application/octet-stream' && file.mimetype !== detected.mime)
    ) {
      const reason = 'File content, MIME type, and extension do not match an allowed format';
      await this.events.record({
        type: SecurityEventType.FILE_UPLOAD_BLOCKED,
        severity: 'HIGH',
        userId,
        resourceType: 'Document',
        reason,
      });
      throw new UnsupportedMediaTypeException(reason);
    }
    return {
      storageName: randomUUID() + '.' + detected.ext,
      originalName:
        basename(file.originalname)
          .replace(/[\x00-\x1f"\\/\x7f]/g, '_')
          .slice(0, 180)
          .replace(/[\uD800-\uDBFF]$/, '_') || 'document',
      mimeType: detected.mime,
      extension: detected.ext,
      size: file.size,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
    };
  }
}
