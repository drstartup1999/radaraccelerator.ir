import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { RoadmapAdminController, RoadmapAdminService } from './roadmap-admin.js';
import { RoadmapService } from './roadmap.service.js';

/** Acceleration: program roadmap templates and each participant company's roadmap (6.1). */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule],
  controllers: [RoadmapAdminController],
  providers: [RoadmapService, RoadmapAdminService],
  exports: [RoadmapService],
})
export class AccelerationModule {}
