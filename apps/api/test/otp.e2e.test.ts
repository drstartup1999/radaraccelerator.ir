import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { APP_CONFIG, loadConfig } from '../src/core/config.js';
import { PrismaService } from '../src/core/prisma.service.js';
import { SmsSender } from '../src/modules/identity/sms.adapter.js';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://radar:radar@localhost:5432/radar_test';
process.env.APP_ENV = 'test';
process.env.OTP_RESEND_SECONDS = '0';

/** Who was texted. The real code is random here (no fixed dev code), so nothing else can sign in. */
const sent: string[] = [];
const spySms: SmsSender = {
  sendOtp: async (mobile: string) => void sent.push(mobile),
  sendText: async () => undefined,
  describe: () => ({ provider: 'spy', live: false, secrets: [] }),
};

let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  const config = { ...loadConfig({ ...process.env, OTP_DEV_FIXED_CODE: '' }), otpMaxPerIpHour: 4, otpMaxPerHour: 100 };
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(APP_CONFIG).useValue(config)
    .overrideProvider(SmsSender).useValue(spySms)
    .compile();
  app = configureApp(mod.createNestApplication());
  await app.init();
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());
beforeEach(async () => {
  sent.length = 0;
  await prisma.client.otpChallenge.deleteMany({});
});

const ask = (mobile: string, purpose?: 'sign_in' | 'register') =>
  request(app.getHttpServer()).post('/auth/otp/request').send(purpose ? { mobile, purpose } : { mobile });

describe('who receives a code', () => {
  it('sign-in texts existing accounts only, with the same answer for unknown numbers', async () => {
    const known = await ask('09000000001').expect(200);
    const unknown = await ask('09000000601').expect(200);
    expect(unknown.body).toEqual(known.body);
    expect(sent).toEqual(['09000000001']);
  });

  it('sign-up also texts numbers that have no account yet', async () => {
    await ask('09000000602', 'register').expect(200);
    expect(sent).toEqual(['09000000602']);
  });

  it('never texts a disabled account', async () => {
    const mobile = '09000000603';
    await prisma.client.user.upsert({ where: { mobile }, update: { status: 'inactive' }, create: { mobile, fullName: 'غیرفعال', status: 'inactive' } });
    await ask(mobile, 'register').expect(200);
    await ask(mobile).expect(200);
    expect(sent).toEqual([]);
  });
});

describe('limits per IP address', () => {
  it('stops one address from requesting codes for many numbers', async () => {
    for (let i = 0; i < 4; i++) await ask(`0900000070${i}`, 'register').expect(200);
    const res = await ask('09000000709', 'register').expect(429);
    expect(JSON.stringify(res.body)).toContain('بیش از حد مجاز');
  });
});
