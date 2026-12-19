import { Module } from '@nestjs/common';
import { PartnersImportTarget } from './import-target.js';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { FilesModule } from '../files/files.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { AdminPartnersController, CompanyPartnersController } from './partners.controller.js';
import { PartnersService } from './partners.service.js';
import { PartnersDashboardWidget } from './dashboard-widget.js';

/** Partner directory (6.4b, P-50): categories, partners, logos and contact/introduction requests. */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, CompaniesModule, FilesModule],
  controllers: [AdminPartnersController, CompanyPartnersController],
  providers: [PartnersService, PartnersImportTarget, PartnersDashboardWidget],
  exports: [PartnersService],
})
export class PartnersModule {}
