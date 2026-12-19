/**
 * RADAR load test (8.1c). Target from hamed: ~100 trainees/day at launch; we test 10x that,
 * i.e. up to 200 people using the site at the same moment.
 *
 *   k6 run -e BASE=https://staging.radaraccelerator.ir loadtest/radar.js
 *
 * Mix (per virtual user, with 2-6 s "reading time" between pages, like a real person):
 *   45% visitors on the public site, 35% companies in their workspace, 12% coaches, 8% admins.
 * Signed-in users use the seeded test accounts, so run it only on staging or locally (never production).
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE = __ENV.BASE || 'http://localhost:3000';
const API = __ENV.API || 'http://localhost:4000'; // only used once in setup() to sign in
const CODE = __ENV.OTP_CODE || '11111';
const PEAK = Number(__ENV.PEAK || 200);

export const options = {
  scenarios: {
    day: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: PEAK / 2 },
        { duration: '1m', target: PEAK },
        { duration: '3m', target: PEAK },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{kind:page}': ['p(95)<1500'],
    'http_req_duration{kind:api}': ['p(95)<800'],
    checks: ['rate>0.99'],
  },
};

const ACCOUNTS = { company: ['09000000003', '09000000002', '09000000001'], coach: ['09000000011'], admin: ['09000000021'] };

export function setup() {
  const sessions = {};
  for (const [role, mobiles] of Object.entries(ACCOUNTS)) {
    sessions[role] = mobiles.map((mobile) => {
      http.post(`${API}/auth/otp/request`, JSON.stringify({ mobile }), { headers: { 'content-type': 'application/json' } });
      const res = http.post(`${API}/auth/otp/verify`, JSON.stringify({ mobile, code: CODE }), { headers: { 'content-type': 'application/json' } });
      const m = String(res.headers['Set-Cookie'] || '').match(/radar_session=([^;]+)/);
      if (!m) throw new Error(`sign-in failed for ${mobile}: ${res.status}`);
      return m[1];
    });
  }
  return sessions;
}

function page(path, cookie, name) {
  const res = http.get(`${BASE}${path}`, { headers: cookie ? { cookie: `radar_session=${cookie}` } : {}, tags: { kind: 'page', name: name || path }, redirects: 0 });
  check(res, { [`${name || path} 200`]: (r) => r.status === 200 });
  sleep(2 + Math.random() * 4);
}

function api(path, cookie) {
  const res = http.get(`${BASE}/api${path}`, { headers: { cookie: `radar_session=${cookie}` }, tags: { kind: 'api', name: `/api${path}` } });
  check(res, { [`/api${path} 200`]: (r) => r.status === 200 });
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export default function (sessions) {
  const r = Math.random();
  if (r < 0.45) {
    group('visitor', () => {
      page('/');
      page('/programs');
      page(pick(['/about', '/services', '/faq', '/news', '/resources', '/contact']));
      page('/login');
    });
  } else if (r < 0.8) {
    const s = pick(sessions.company);
    group('company', () => {
      page('/workspace/dashboard', s);
      api('/me/notifications/summary?audience=company', s);
      page(pick(['/workspace/tasks', '/workspace/program', '/workspace/program/resources', '/workspace/performance']), s);
      page(pick(['/workspace/support', '/workspace/communication', '/workspace/company', '/workspace/notifications']), s);
    });
  } else if (r < 0.92) {
    const s = pick(sessions.coach);
    group('coach', () => {
      page('/coach', s);
      page('/coach/companies', s);
      page(pick(['/coach/monitoring', '/coach/meetings', '/coach/admission']), s);
    });
  } else {
    const s = pick(sessions.admin);
    group('admin', () => {
      page('/admin', s);
      page(pick(['/admin/companies', '/admin/reports', '/admin/finance', '/admin/support']), s);
    });
  }
}
