import type { EventTone } from '@radar/contracts';

/** Event colours come from design tokens by tone (never raw colours). */
export const TONE_CHIP: Record<EventTone, string> = {
  primary: 'border-primary bg-primary-soft text-text-strong',
  accent: 'border-accent bg-accent-soft text-text-strong',
  success: 'border-success bg-success-soft text-text-strong',
  warning: 'border-warning bg-warning-soft text-text-strong',
  danger: 'border-danger bg-danger-soft text-text-strong',
  neutral: 'border-muted bg-surface-2 text-text-strong',
};
export const TONE_EDGE: Record<EventTone, string> = { primary: 'border-s-primary', accent: 'border-s-accent', success: 'border-s-success', warning: 'border-s-warning', danger: 'border-s-danger', neutral: 'border-s-muted' };
export const TONE_DOT: Record<EventTone, string> = { primary: 'bg-primary', accent: 'bg-accent', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', neutral: 'bg-muted' };
