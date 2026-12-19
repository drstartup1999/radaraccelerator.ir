// Module Registry: every module's manifest. `pnpm gen module <name>` adds a line here.
import type { ModuleManifest } from './manifest.js';
import acceleration from '../acceleration/module.manifest.js';
import access from '../access/module.manifest.js';
import admission from '../admission/module.manifest.js';
import audit from '../audit/module.manifest.js';
import branding from '../branding/module.manifest.js';
import calendar from '../calendar/module.manifest.js';
import cms from '../cms/module.manifest.js';
import companies from '../companies/module.manifest.js';
import crm from '../crm/module.manifest.js';
import files from '../files/module.manifest.js';
import finance from '../finance/module.manifest.js';
import forms from '../forms/module.manifest.js';
import identity from '../identity/module.manifest.js';
import learning from '../learning/module.manifest.js';
import mentorship from '../mentorship/module.manifest.js';
import notifications from '../notifications/module.manifest.js';
import partners from '../partners/module.manifest.js';
import programs from '../programs/module.manifest.js';
import reporting from '../reporting/module.manifest.js';
import support from '../support/module.manifest.js';
import workspace from '../workspace/module.manifest.js';
import backup from '../backup/module.manifest.js';
// gen:module-imports

export const MANIFESTS: ModuleManifest[] = [
  workspace,
  identity,
  access,
  branding,
  forms,
  calendar,
  files,
  notifications,
  audit,
  programs,
  companies,
  admission,
  acceleration,
  learning,
  mentorship,
  partners,
  finance,
  support,
  cms,
  crm,
  reporting,
  backup,
  // gen:module-list
];
