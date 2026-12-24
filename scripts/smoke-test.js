const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workdollar-smoke-'));
const dbPath = path.join(tempDir, 'db.json');
const port = 43000 + crypto.randomInt(0, 15000);
const baseUrl = 'http://127.0.0.1:' + port;
const adminEmail = 'ci-admin-' + crypto.randomBytes(3).toString('hex') + '@workdollar.test';
const adminPassword = 'CI-Test-Password-2026!';
let logs = '';
let server;

function cookieFrom(response) {
  const list = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean);
  return list.map(value => value.split(';')[0]).join('; ');
}
async function request(route, options = {}) {
  const response = await fetch(baseUrl + route, {
    ...options,
    headers: {
      ...(options.cookie ? { Cookie: options.cookie } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(route + ' failed (' + response.status + '): ' + (payload.error || 'unknown error'));
  return { response, payload };
}
async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    if (server.exitCode !== null) throw new Error('Server exited early. ' + logs);
    try {
      const response = await fetch(baseUrl + '/api/health');
      if (response.ok) return;
    } catch (_) {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('Server did not become ready. ' + logs);
}
async function main() {
  server = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      SESSION_SECRET: crypto.randomBytes(48).toString('hex'),
      WORKDOLLAR_DB_PATH: dbPath,
      SEED_DEMO_JOBS: 'true',
      ADMIN_EMAIL: adminEmail,
      ADMIN_PASSWORD: adminPassword,
      ADMIN_NAME: 'CI Admin'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  server.stdout.on('data', chunk => { logs += chunk.toString(); });
  server.stderr.on('data', chunk => { logs += chunk.toString(); });

  await waitForServer();
  const health = await request('/api/health');
  assert.equal(health.payload.ok, true, 'health endpoint should return ok');

  const listing = await request('/api/jobs');
  assert.equal(listing.payload.jobs.length, 25, 'exactly 25 demo sample jobs should be seeded');
  assert.ok(listing.payload.jobs.every(job => job.isDemo === true), 'all seeded listings must be marked as demo');

  const register = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'CI Test Freelancer',
      email: 'freelancer-' + crypto.randomBytes(3).toString('hex') + '@workdollar.test',
      country: 'Bangladesh',
      phone: '+880 1700000000',
      password: 'Freelancer-Test-2026!',
      confirmAdult: true,
      acceptTerms: true
    }
  });
  const freelancerCookie = cookieFrom(register.response);
  assert.ok(freelancerCookie.includes('workdollar_session='), 'registration should set a session cookie');

  const clientRegister = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'CI Test Client',
      email: 'client-' + crypto.randomBytes(3).toString('hex') + '@workdollar.test',
      country: 'Bangladesh',
      phone: '',
      password: 'Client-Test-Password-2026!',
      confirmAdult: true,
      acceptTerms: true
    }
  });
  const clientCookie = cookieFrom(clientRegister.response);
  const createdJob = await request('/api/jobs', {
    method: 'POST',
    cookie: clientCookie,
    body: {
      title: 'CI smoke test sample project',
      description: 'A real user-created test listing for validating proposals and delivery approval.',
      category: 'Web Development',
      budget: 20,
      deadline: '2027-01-10'
    }
  });
  const chosenJob = createdJob.payload.job;

  const apply = await request('/api/jobs/' + chosenJob.id + '/apply', {
    method: 'POST',
    cookie: freelancerCookie,
    body: { coverLetter: 'I can complete this test project and provide an organized delivery.' }
  });
  assert.equal(apply.payload.proposal.status, 'pending');

  const privateDetail = await request('/api/jobs/' + chosenJob.id, { cookie: freelancerCookie });
  assert.equal(privateDetail.payload.proposals.length, 1, 'freelancer should only see their own proposal');
  assert.equal(privateDetail.payload.proposals[0].freelancerId, register.payload.user.id);

  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: adminEmail, password: adminPassword }
  });
  const adminCookie = cookieFrom(adminLogin.response);
  assert.ok(adminCookie.includes('workdollar_session='), 'admin login should set a session cookie');

  const overview = await request('/api/admin/overview', { cookie: adminCookie });
  assert.equal(overview.payload.counts.demoJobs, 25, 'admin overview should show 25 demo sample jobs');

  await request('/api/jobs/' + chosenJob.id + '/award/' + apply.payload.proposal.id, {
    method: 'POST',
    cookie: clientCookie
  });
  await request('/api/jobs/' + chosenJob.id + '/submit', {
    method: 'POST',
    cookie: freelancerCookie,
    body: { delivery: 'Test delivery complete. Preview: https://example.com/sample-preview' }
  });
  const approval = await request('/api/jobs/' + chosenJob.id + '/approve', {
    method: 'POST',
    cookie: clientCookie
  });
  assert.equal(approval.payload.job.status, 'completed', 'client should be able to approve a live user-posted test job');

  const updatedMe = await request('/api/me', { cookie: freelancerCookie });
  assert.ok(updatedMe.payload.user.demoBalance > 25, 'approved work should release simulated demo credits');

  console.log('WorkDollar smoke test passed: health, 25 demo jobs, registration, proposal privacy, admin review, delivery, and demo credit approval.');
}
main()
  .catch(err => {
    console.error(err.stack || err);
    process.exitCode = 1;
  })
  .finally(() => {
    if (server && server.exitCode === null) server.kill('SIGTERM');
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}
  });
