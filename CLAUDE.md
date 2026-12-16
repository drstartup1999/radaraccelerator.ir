# RADAR — working rules for Claude

## Product
RADAR is a Persian (RTL) export-acceleration platform: public website + Company, Coach, Mentor/Evaluator, Strategic Council and Admin workspaces on one backend. It is a FINAL product, not an MVP: every page ships complete (loading, empty, error, locked states; mobile; light/dark) or not at all.

## Start here (every session)
Read `docs/process/STATUS.md` first: it says where the build is, what is waiting on hamed, and the exact next step. Then `docs/process/README.md` for the rest of the process files.

## Sources of truth (in priority order)
1. `docs/decisions.md` — approved decisions override the specs.
2. `docs/specs/` — the original requirements, verbatim. Never edit requirement text; record changes in decisions.md.
3. `docs/architecture/` — module map and data model.

## Non-negotiables
- Do not invent business processes, roles, stages or modules. If something is undefined, ask.
- Access control is enforced in the backend through the central capability engine. Never scatter role/lifecycle checks in pages.
- Lifecycle lives on Enrollment (company × program), not on Company.
- Modules talk only through public services or domain events; never query another module's tables. New modules come from `pnpm gen module` and are registered in the Module Registry.
- No hardcoded brand values: colors, font, logo come from design tokens (CSS variables) fed by brand settings.
- Never expose internal evaluation scores, evaluator notes or council deliberations to company users.
- Nothing is silently overwritten: snapshots, versioned forms, price/tax snapshots, lifecycle history, audit log.
- Money is stored in IRR (integer), displayed in Toman. Dates stored UTC, shown Jalali by default (Asia/Tehran).
- Never fabricate content (addresses, stats, partners, testimonials). Use clearly marked placeholders.

## Design
- Font Vazirmatn. Primary #35BDD1 (surfaces, charts), text on primary buttons is black; blue text/links use the darker tone (~#0E7C8C). Accent #FFA62F for limited emphasis. Background #FAF9F6.
- Minimal corporate style (TrustVest reference), Lucide icons, cards 12–16px radius, controls 44–48px.
- Every page is reviewed in screenshots at desktop, tablet and mobile, light and dark, before merge.

## Workflow
- Build one review checkpoint at a time (see the build plan). Each checkpoint ends with a PR, a staging preview and screenshots; merge only after hamed approves.
- Keep PRs small and focused on one checkpoint.
- **After every step, record it in GitHub (D-09).** In the same branch/PR: update `docs/process/STATUS.md` (current state + next step), add a dated entry to `docs/process/progress-log.md`, add hamed's new requests verbatim to `docs/process/conversation-requests.md`, new decisions to `docs/decisions.md`, and update `build-plan.md` / `inputs-needed.md` when they change. Nothing important may live only in chat or memory.
