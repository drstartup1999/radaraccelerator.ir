import { Injectable, type OnModuleInit } from '@nestjs/common';
import { PROGRAM_STATUS_LABELS } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { DashboardWidgetRegistry } from '../reporting/dashboard-widgets.js';
import { AdmissionDecisionsService } from './admission-decisions.service.js';

/** Dashboard: companies by lifecycle position, and the admission pipeline of open programs (Admin §3). */
@Injectable()
export class CompaniesDashboardWidgets implements OnModuleInit {
  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
    private readonly decisions: AdmissionDecisionsService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'companies',
      title: 'شرکت‌ها و چرخه‌ی عمر',
      order: 20,
      permission: 'companies.view',
      load: async () => {
        const db = this.prisma.client;
        const [companies, applicants, participants, graduated, latest] = await Promise.all([
          db.company.count(),
          db.enrollment.count({ where: { level: 'applicant', subStatus: 'active' } }),
          db.enrollment.count({ where: { level: 'accepted', subStatus: 'active' } }),
          db.enrollment.count({ where: { subStatus: 'graduated' } }),
          db.company.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, name: true, createdAt: true, sector: true } }),
        ]);
        return {
          key: 'companies',
          title: 'شرکت‌ها و چرخه‌ی عمر',
          href: '/admin/companies',
          metrics: [
            { label: 'همه‌ی شرکت‌ها', value: companies, href: '/admin/companies' },
            { label: 'متقاضی', value: applicants, href: '/admin/companies' },
            { label: 'شرکت‌کننده‌ی فعال', value: participants, href: '/admin/companies', tone: 'success' as const },
            { label: 'فارغ‌التحصیل', value: graduated, href: '/admin/companies' },
          ],
          items: latest.map((c) => ({ title: c.name, meta: c.sector ? `ثبت‌نام · ${c.sector}` : 'ثبت‌نام', at: c.createdAt.toISOString(), href: `/admin/companies/${c.id}` })),
          empty: 'هنوز شرکتی ثبت‌نام نکرده است.',
        };
      },
    });

    this.registry.register({
      key: 'admission',
      title: 'پذیرش و ارزیابی',
      order: 10,
      permission: 'programs.view',
      load: async () => {
        const open = await this.programs.withStatus(['upcoming', 'ongoing']);
        const pages = await Promise.all(open.map(async (p) => ({ p, page: await this.decisions.list(p.id, { filter: 'all', q: '' }) })));
        const sum = (k: 'action' | 'in_progress' | 'announced') => pages.reduce((n, x) => n + x.page.counts[k], 0);
        const action = sum('action');
        const first = pages.find((x) => x.page.counts.action)?.p;
        return {
          key: 'admission',
          title: 'پذیرش و ارزیابی',
          href: '/admin/programs',
          metrics: [
            { label: 'متقاضی منتظر تصمیم شما', value: action, tone: action ? ('attention' as const) : ('neutral' as const), action: true, href: first ? `/admin/programs/${first.id}/applicants` : null },
            { label: 'در جریان ارزیابی', value: sum('in_progress') },
            { label: 'نتیجه اعلام شد', value: sum('announced') },
          ],
          items: pages
            .filter((x) => x.page.counts.action || x.page.counts.in_progress)
            .sort((a, b) => b.page.counts.action - a.page.counts.action)
            .slice(0, 5)
            .map(({ p, page }) => ({
              title: p.title,
              meta: [page.counts.action ? `${page.counts.action} منتظر تصمیم` : null, page.counts.in_progress ? `${page.counts.in_progress} در ارزیابی` : null, PROGRAM_STATUS_LABELS[p.status]].filter(Boolean).join(' · '),
              href: `/admin/programs/${p.id}/applicants${page.counts.action ? '' : '?filter=in_progress'}`,
              tone: page.counts.action ? ('attention' as const) : undefined,
            })),
          empty: 'در برنامه‌های باز، درخواستی در جریان نیست.',
        };
      },
    });
  }
}
