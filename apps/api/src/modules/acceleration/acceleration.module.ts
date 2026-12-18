import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { RoadmapAdminController, RoadmapAdminService } from './roadmap-admin.js';
import { RoadmapService } from './roadmap.service.js';
import { ProgramTasksAdminController, ProgramTasksAdminService } from './task-admin.js';
import { TaskService } from './task.service.js';

/** Acceleration: program roadmap templates and company roadmaps (6.1a), program tasks and company tasks (6.1b). */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, FilesModule],
  controllers: [RoadmapAdminController, ProgramTasksAdminController],
  providers: [RoadmapService, RoadmapAdminService, TaskService, ProgramTasksAdminService],
  exports: [RoadmapService, TaskService],
})
export class AccelerationModule {}
