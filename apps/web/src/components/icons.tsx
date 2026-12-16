import type { NavIcon } from '@radar/contracts';
import {
  Activity, Building2, CalendarDays, ChartLine, ClipboardCheck, FileText, FolderKanban, Globe, GraduationCap,
  Handshake, LayoutDashboard, LifeBuoy, ListChecks, MessagesSquare, Scale, Settings, ShieldCheck, Users, Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<NavIcon, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  'building-2': Building2,
  'graduation-cap': GraduationCap,
  'list-checks': ListChecks,
  'messages-square': MessagesSquare,
  'chart-line': ChartLine,
  'clipboard-check': ClipboardCheck,
  activity: Activity,
  'calendar-days': CalendarDays,
  users: Users,
  handshake: Handshake,
  'file-text': FileText,
  scale: Scale,
  'folder-kanban': FolderKanban,
  'shield-check': ShieldCheck,
  globe: Globe,
  wallet: Wallet,
  'life-buoy': LifeBuoy,
  settings: Settings,
};

export function NavIconView({ name, className }: { name: NavIcon; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden strokeWidth={1.75} />;
}
