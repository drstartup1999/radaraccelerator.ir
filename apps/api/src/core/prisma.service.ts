import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createPrismaClient, type PrismaClient } from '@radar/db';
import { APP_CONFIG, type AppConfig } from './config.js';

/** Single database client. Each module only touches its own tables through it (see module-map.md). */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.client = createPrismaClient(config.databaseUrl);
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}
