import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLocalServer, createLocalUser } from '../src/server.mjs';

const originalHost = process.env.CLM_LAN_HOST;
process.env.CLM_LAN_HOST = '127.0.0.1';

const tempDir = mkdtempSync(join(tmpdir(), 'clm-lan-test-'));
const app = createLocalServer({ dbPath: join(tempDir, 'test.sqlite'), enabled: true });
createLocalUser(app.db, {
  email: 'byoscarelieser@gmail.com',
  fullName: 'Superadministrador de Prueba',
  role: 'SUPERADMINISTRADOR',
  password: 'Prueba-Segura-2026!',
});

let baseUrl;
const serverReady = app.listen(0).then(address => {
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await serverReady;
  await app.close();
  rmSync(tempDir, { recursive: true, force: true });
  if (originalHost === undefined) delete process.env.CLM_LAN_HOST;
  else process.env.CLM_LAN_HOST = originalHost;
});

test('authenticates a local user and persists shared records with revision checks', async () => {
  await serverReady;
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'byoscarelieser@gmail.com', password: 'Prueba-Segura-2026!' }),
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

  const saved = await fetch(`${baseUrl}/api/records`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      collection: 'enrollments',
      id: 'enrollment-1',
      data: { student_name: 'Estudiante de prueba' },
      expected_revision: 0,
    }),
  });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).revision, 1);

  const staleWrite = await fetch(`${baseUrl}/api/records`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      collection: 'enrollments',
      id: 'enrollment-1',
      data: { student_name: 'Cambio obsoleto' },
      expected_revision: 0,
    }),
  });
  assert.equal(staleWrite.status, 409);

  const records = await fetch(`${baseUrl}/api/records?collection=enrollments`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(records.status, 200);
  const result = await records.json();
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].data.student_name, 'Estudiante de prueba');
});

test('keeps LAN access disabled by default and blocks unauthenticated use', async () => {
  const disabledApp = createLocalServer({
    dbPath: join(tempDir, 'disabled.sqlite'),
    enabled: false,
  });
  const address = await disabledApp.listen(0);
  try {
    const health = await fetch(`http://127.0.0.1:${address.port}/api/health`);
    assert.equal((await health.json()).enabled, false);
    const login = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'not-a-password' }),
    });
    assert.equal(login.status, 503);
  } finally {
    await disabledApp.close();
  }
});

test('requires HTTPS before binding to the LAN', async () => {
  const previousHost = process.env.CLM_LAN_HOST;
  process.env.CLM_LAN_HOST = '0.0.0.0';
  const lanApp = createLocalServer({ dbPath: join(tempDir, 'tls-required.sqlite'), enabled: true });
  try {
    assert.throws(() => lanApp.listen(0), /HTTPS/);
  } finally {
    lanApp.db.close();
    if (previousHost === undefined) delete process.env.CLM_LAN_HOST;
    else process.env.CLM_LAN_HOST = previousHost;
  }
});
