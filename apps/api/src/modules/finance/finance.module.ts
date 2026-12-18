import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { IdentityModule } from '../identity/identity.module.js';
import { LearningModule } from '../learning/learning.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { FinanceAdminController } from './finance-admin.controller.js';
import { FinanceAdminService } from './finance-admin.service.js';

/** The one financial core (Global Finance spec): 7.1a prices, charges, gateway setting and discount codes (P-56). */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, CompaniesModule, LearningModule],
  controllers: [FinanceAdminController],
  providers: [FinanceAdminService],
  exports: [FinanceAdminService],
})
export class FinanceModule {}
