import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { IdentityModule } from '../identity/identity.module.js';
import { LearningModule } from '../learning/learning.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { FinanceAdminController } from './finance-admin.controller.js';
import { FinanceAdminService } from './finance-admin.service.js';
import { TestGateway } from './gateway.js';
import { CompanyFinanceController, PaymentsController } from './orders.controller.js';
import { OrdersAdminService } from './orders-admin.service.js';
import { OrdersService } from './orders.service.js';

/** The one financial core (Global Finance spec): prices, charges, gateway and discount codes (7.1a, P-56); orders, invoices and payments (7.1b, P-57); finance's orders, transactions and refunds (7.1c, P-58). */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, CompaniesModule, LearningModule],
  controllers: [FinanceAdminController, CompanyFinanceController, PaymentsController],
  providers: [FinanceAdminService, OrdersService, OrdersAdminService, TestGateway],
  exports: [FinanceAdminService],
})
export class FinanceModule {}
