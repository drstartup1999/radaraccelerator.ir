#!/usr/bin/env node
/**
 * pnpm gen module <name>
 * Scaffolds a self-contained module following docs/architecture/module-map.md and registers it
 * in the Module Registry. Nothing outside the new module is changed except the registry list.
 */
import fs from 'node:fs';
import path from 'node:path';

const [kind, name] = process.argv.slice(2);
if (kind !== 'module' || !name || !/^[a-z][a-z0-9-]*$/.test(name)) {
  console.error('Usage: pnpm gen module <name>   (lowercase, letters/digits/dashes)');
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, '../..');
const camel = name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const pascal = camel[0].toUpperCase() + camel.slice(1);

const files = {
  [`apps/api/src/modules/${name}/module.manifest.ts`]: `import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: '${name}',
  title: '${name}',
  kind: 'domain',
  owns: 'TODO: describe the data this module owns',
  events: [],
  // Add navigation entries here, e.g.
  // { key: 'admin.${name}', workspace: 'admin', label: '…', description: '…', path: '/${name}', icon: 'settings', order: 90,
  //   access: { kind: 'adminPermission', anyOf: ['system.manage'] } },
  nav: [],
});
`,
  [`apps/api/src/modules/${name}/${name}.module.ts`]: `import { Module } from '@nestjs/common';
import { ${pascal}Controller } from './${name}.controller.js';
import { ${pascal}Service } from './${name}.service.js';

/** Public surface: ${pascal}Service and the events in module.manifest.ts. Other modules use nothing else. */
@Module({ controllers: [${pascal}Controller], providers: [${pascal}Service], exports: [${pascal}Service] })
export class ${pascal}Module {}
`,
  [`apps/api/src/modules/${name}/${name}.service.ts`]: `import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';

@Injectable()
export class ${pascal}Service {
  constructor(private readonly prisma: PrismaService) {}
}
`,
  [`apps/api/src/modules/${name}/${name}.controller.ts`]: `import { Controller } from '@nestjs/common';
import { ${pascal}Service } from './${name}.service.js';

// Protect endpoints with @RequireCapability('<workspace>.<nav-key>') from ../access/capability.guard.js
@Controller('${name}')
export class ${pascal}Controller {
  constructor(private readonly service: ${pascal}Service) {}
}
`,
  [`packages/db/prisma/${name}.prisma`]: `// Module: ${name} — tables owned by this module only.
`,
  [`packages/contracts/src/${name}.ts`]: `// Shared types and Zod schemas for the ${name} module.
export {};
`,
  [`apps/web/src/features/${name}/README.md`]: `# ${name} (web)\n\nPages and components of the ${name} module.\n`,
  [`docs/specs/modules/${name}.md`]: `# ${name}\n\n## Goal\n\n## Roles and access\n\n## Data\n\n## States (loading, empty, error, locked)\n\n## Acceptance criteria\n`,
};

for (const [rel, content] of Object.entries(files)) {
  const abs = path.join(root, rel);
  if (fs.existsSync(abs)) {
    console.error(`Already exists: ${rel}`);
    process.exit(1);
  }
}
for (const [rel, content] of Object.entries(files)) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  console.log(`created ${rel}`);
}

const reg = path.join(root, 'apps/api/src/modules/registry/manifests.ts');
let src = fs.readFileSync(reg, 'utf8');
src = src.replace('// gen:module-imports', `import ${camel} from '../${name}/module.manifest.js';\n// gen:module-imports`);
src = src.replace('  // gen:module-list', `  ${camel},\n  // gen:module-list`);
fs.writeFileSync(reg, src);
console.log('registered in apps/api/src/modules/registry/manifests.ts');

const contracts = path.join(root, 'packages/contracts/src/index.ts');
fs.appendFileSync(contracts, `export * from './${name}.js';\n`);

console.log(`\nNext: add ${pascal}Module to apps/api/src/app.module.ts, write docs/specs/modules/${name}.md, then add nav entries.`);
