import { Injectable } from '@nestjs/common';
import type { AdminPermission, DashboardWidget } from '@radar/contracts';

/**
 * Admin dashboard widgets (Admin spec §3; 8.2a). Like report sources, each module registers the widget it owns
 * from its own providers (reading only its own tables and other modules' public services); the dashboard only
 * picks the ones the admin may see and runs them.
 */
export interface DashboardWidgetSource {
  key: string;
  /** Shown when the widget cannot be loaded. */
  title: string;
  /** Position on the page, smaller first. */
  order: number;
  /** The admin permission the widget's data needs. */
  permission: AdminPermission;
  load(userId: string): Promise<DashboardWidget>;
}

@Injectable()
export class DashboardWidgetRegistry {
  private readonly widgets = new Map<string, DashboardWidgetSource>();

  register(w: DashboardWidgetSource): void {
    if (this.widgets.has(w.key)) throw new Error(`Dashboard widget ${w.key} is registered twice`);
    this.widgets.set(w.key, w);
  }

  list(): DashboardWidgetSource[] {
    return [...this.widgets.values()].sort((a, b) => a.order - b.order);
  }
}

