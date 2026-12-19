/**
 * Production-safe start-up (8.1d). Runs on every API start, in every environment, after migrations:
 *  1. the baseline (brand defaults, built-in permission profiles), and
 *  2. the first super admin, only while the platform has none: ADMIN_MOBILE (+ ADMIN_NAME).
 * Creates no test data. Idempotent.
 */
import path from 'node:path';
import { config } from 'dotenv';
import { applyBaseline } from './baseline.js';
import { createPrismaClient } from './index.js';

config({ path: path.resolve(import.meta.dirname, '../../../.env') });

const MOBILE = /^09\d{9}$/;

async function main() {
  const prisma = createPrismaClient();
  try {
    await applyBaseline(prisma);
    const mobile = process.env.ADMIN_MOBILE?.trim();
    const hasSuperAdmin = await prisma.roleAssignment.count({ where: { role: 'super_admin' } });
    if (hasSuperAdmin) return console.log('Baseline applied. A super admin already exists.');
    if (!mobile) return console.warn('Baseline applied. No super admin yet: set ADMIN_MOBILE (and ADMIN_NAME) and restart.');
    if (!MOBILE.test(mobile)) throw new Error('ADMIN_MOBILE must look like 09xxxxxxxxx');
    const fullName = process.env.ADMIN_NAME?.trim() || 'مدیر ارشد';
    const user = await prisma.user.upsert({ where: { mobile }, create: { mobile, fullName, preference: { create: {} } }, update: {} });
    await prisma.roleAssignment.create({ data: { userId: user.id, role: 'super_admin' } });
    await prisma.auditLog.create({ data: { actorId: null, action: 'user.bootstrap_super_admin', entityType: 'user', entityId: user.id, data: { source: 'ADMIN_MOBILE' } } });
    console.log(`Baseline applied. First super admin created for ${mobile.slice(0, 4)}*****${mobile.slice(-2)}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
