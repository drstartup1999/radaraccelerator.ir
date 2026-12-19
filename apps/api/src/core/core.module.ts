import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, loadConfig } from './config.js';
import { DomainEvents } from './events.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => loadConfig() }, PrismaService, DomainEvents],
  exports: [APP_CONFIG, PrismaService, DomainEvents],
})
export class CoreModule {}
