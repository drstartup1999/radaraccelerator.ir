# RADAR design system

Decided in checkpoint 1.1 → **D-12: calm panels (direction A) + geometric public site and phase card (direction B).**
Live page (non-production only): `/review/design-system` (`?theme=dark` for dark). Screenshots: `docs/reviews/1.2/`.
Code: tokens in `packages/ui/src/tokens.css`, components in `packages/ui/src/`. Pages use token names, never raw hex.

## Principles
- Workspaces are calm: paper background, white surfaces, hairline borders, blue only for action, active and progress.
- The public site and the phase card carry the brand: big primary-blue blocks, chevron motifs from the logo's geometry, black CTAs on blue.
- Colour is never the only signal: status = dot + text, steps = fill + text, charts = legend + table view.
- One primary action per section. Every page has loading, empty, error and locked states.

## Colour (role → token)
| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--color-primary` | #35BDD1 (brand) | same | primary button, active nav, progress, hero blocks |
| `--color-on-primary` | #000 | #000 | text on primary (white fails: 2.25:1) |
| `--color-link` | #0C7685 | #35BDD1 | blue text and links (5.06:1 on bg, 4.87:1 on primary-soft; was #0E7C8C until 8.1b) |
| `--color-accent` | #FFA62F | same | small markers, chart comparison; never a large surface next to blue |
| `--color-ink-block` | #0B1215 | #0B1215 + border | phase card, geometric dark blocks |
| `--color-bg` / `surface` / `surface-2` | #FAF9F6 / #FFF / #F5F7F7 | #0E1416 / #141C1F / #1A2427 | page / cards / hover, table header |
| `--color-border` / `border-strong` | #E7ECEE / #D3DBDE | #253236 / #33444A | dividers / inputs |
| `--color-text-strong` / `text` / `muted` | #000 / 90% ink / #5B6770 | #FFF / #E6EDEF / #9AA9AF | headings / body / secondary |
| success / warning / danger (+ `-soft`, `on-danger`) | #13795B / #8A5300 / #B42318 | #4CC59A / #F3B45B / #F2877E | status only |
| `--chart-1` / `--chart-2` | #1C9FB3 / #E08600 | #2AAFC3 / #D98A12 | chart series (validated: OKLCH band, CVD ΔE ≥ 17, dark contrast ≥ 3:1) |

Brand values (`--brand-*`) are injected from Admin brand settings; semantic tokens derive from them.

## Typography
Vazirmatn (variable), Persian digits, `tabular` class for numbers and money.
Display 56/34 black · page title 32/26 bold · section 22 bold · card title 17 semibold · body 16 (line-height 2) · small 14 · caption 13.

## Shape and spacing
Radius: control 10px, card 14px, hero 22px, badges pill. Control height 46px (40 compact). Content width 1200px; section rhythm 64px desktop / 48px mobile; card padding 20–24px. Shadows: `--shadow-card` (barely there), `--shadow-pop` (menus, dialogs).

## Components (packages/ui)
Button (primary, secondary, ghost, destructive, link, ink, ink-outline; sm/md/lg/icon; loading) · Field + Input, Textarea, Select, Checkbox, Radio, Switch · Badge (status with dot) · Card, StatTile, Avatar · Table (numeric end-aligned, horizontal scroll under 640px) · Tabs (RTL arrow keys) · Alert · Dialog (native, Esc, focus trap) · StatePanel, Skeleton · ProgressBar, PhaseBar (panels), ChevronSteps (geometric signature) · ChevronField, ChevronMark (abstract motifs, never the logo) · BarChart, LineChart (hover tooltip, legend for ≥2 series, dashed target line, table view).

## Motion
150–250ms colour/transform transitions; nothing animates layout; `prefers-reduced-motion` turns transitions off.

## Imagery and icons
Lucide outline icons at 18–20px. Real photos only (no stock people); logo from official files only, never redrawn.
