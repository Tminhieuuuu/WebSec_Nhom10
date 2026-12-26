import { ConfigService } from '@nestjs/config';
import { createApp } from './bootstrap.js';

const app = await createApp();
app.enableShutdownHooks();
await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'), '127.0.0.1');
