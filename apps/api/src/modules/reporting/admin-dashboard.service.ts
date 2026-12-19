import { Controller, Get, Injectable, Logger } from '@nestjs/common';
import { CurrentUser, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { ACTIVITY_LABELS, auditGroupLabel, auditGroupOf, type AdminDashboardView, type DashboardWidget } from '@radar/contracts';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { DashboardWidgetRegistry } from './dashboard-widgets.js';

const ACTIVITY_ITEMS = 6;

/** Admin › Dashboard (Admin spec §3; 8.2a): the widgets this admin may see, plus recent platform activity. */
@Injectable()
export class AdminDashboardService {
  private readonly log = new Logger(AdminDashboardService.name);

  constructor(
    private readonly registry: DashboardWidgetRegistry,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly users: UserDirectoryService,
  ) {}

  async view(userId: string): Promise<AdminDashboardView> {
    const allowed = await this.access.effectivePermissions(userId);
    const sources = this.registry.list().filter((w) => allowed.includes(w.permission));
    const settled = await Promise.allSettled(sources.map((w) => w.load(userId)));
    const widgets: DashboardWidget[] = [];
    const failed: string[] = [];
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled') widgets.push(r.value);
      else {
        this.log.error(`Dashboard widget ${sources[i]!.key} failed: ${String(r.reason)}`);
        failed.push(sources[i]!.title);
      }
    });
    // Recent activity reads the audit log, which needs «مدیریت سیستم» (P-62).
    if (allowed.includes('system.manage')) {
      try {
        widgets.push(await this.activity());
      } catch (e) {
        this.log.error(`Dashboard widget activity failed: ${String(e)}`);
        failed.push('فعالیت‌های اخیر');
      }
    }
    const actions = widgets
      .flatMap((w) => w.metrics.filter((m) => m.action && m.value > 0).map((m) => ({ label: m.label, value: m.value, href: m.href ?? w.href, widget: w.title })))
      .sort((a, b) => b.value - a.value);
    return { actions, widgets, failed };
  }

  private async activity(): Promise<DashboardWidget> {
    const { rows } = await this.audit.search({ q: '', group: '', actorId: '', entity: '', start: null, end: null, skip: 0, take: ACTIVITY_ITEMS });
    const people = await this.users.basics([...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))]);
    return {
      key: 'activity',
      title: 'فعالیت‌های اخیر',
      href: '/admin/reports/activity',
      metrics: [],
      items: rows.map((r) => {
        const label = ACTIVITY_LABELS[r.action];
        const who = r.actorId ? people.get(r.actorId)?.fullName ?? 'کاربر حذف‌شده' : 'سامانه';
        return {
          // Actions without their own wording show their area and the action code, as the activity page does.
          title: label ?? auditGroupLabel(auditGroupOf(r.action)),
          meta: label ? who : `${who} · ${r.action}`,
          at: r.at.toISOString(),
          href: r.entityId ? `/admin/reports/activity?entity=${encodeURIComponent(r.entityId)}` : '/admin/reports/activity',
        };
      }),
      empty: 'هنوز فعالیتی ثبت نشده است.',
    };
  }
}

/** Admin › Dashboard (Admin spec §3; 8.2a). */
@Controller('admin/dashboard')
@RequireCapability('admin.dashboard')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  @Get()
  view(@CurrentUser() user: SessionUser): Promise<AdminDashboardView> {
    return this.dashboard.view(user.id);
  }
}
