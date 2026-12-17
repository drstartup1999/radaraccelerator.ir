import type { OfferingIcon } from '@radar/contracts';
import { FileText, Globe, GraduationCap, Handshake, Network, Users, type LucideIcon } from 'lucide-react';

/** The CMS stores an icon name from a fixed list (OFFERING_ICONS); unknown names cannot be saved. */
const ICONS: Record<OfferingIcon, LucideIcon> = {
  'graduation-cap': GraduationCap,
  users: Users,
  handshake: Handshake,
  network: Network,
  'file-text': FileText,
  globe: Globe,
};

export function OfferingIconView({ name, className }: { name: OfferingIcon; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
}
