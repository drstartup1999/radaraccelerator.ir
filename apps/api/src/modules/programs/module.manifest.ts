import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'programs',
  title: 'برنامه‌ها و فعالیت‌ها',
  kind: 'domain',
  owns: 'برنامه، مراحل پذیرش، فازها، کارکنان برنامه (فضای کوچینگ هر برنامه)',
  events: ['program.published', 'program.staff_changed'],
  nav: [
    {
      key: 'admin.programs', workspace: 'admin', label: 'برنامه‌ها و فعالیت‌ها',
      description: 'ساخت و مدیریت برنامه‌ها، دوره‌ها، فرم‌ساز و یادآورها.',
      path: '/programs', icon: 'folder-kanban', order: 20, access: { kind: 'adminPermission', anyOf: ['programs.view'] },
    },
  ],
});
