import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  health() {
    return { status: 'ok', service: 'securedocs-api', timestamp: new Date().toISOString() };
  }
}
