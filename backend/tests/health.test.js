import test from 'node:test';
import assert from 'node:assert/strict';
import { initFirebase } from '../src/config/firebase.js';
import { createApp } from '../src/app.js';

test('Parte 1: endpoints base (/health, /api/firebase/status, /api/recursos)', async (t) => {
  process.env.USE_MEMORY_DB = 'true';
  initFirebase();
  const app = createApp();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  t.after(() => server.close());

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);

  const fbRes = await fetch(`${baseUrl}/api/firebase/status`);
  assert.equal(fbRes.status, 200);
  const fbJson = await fbRes.json();
  assert.equal(fbJson.status, 'conectado');
  assert.equal(fbJson.modo, 'local');

  const recRes = await fetch(`${baseUrl}/api/recursos`);
  assert.equal(recRes.status, 200);
  const recJson = await recRes.json();
  assert.equal(Array.isArray(recJson.recursos), true);
  assert.deepEqual(
    recJson.recursos.map((r) => r.id),
    ['energia', 'agua']
  );
});

test('initFirebase rejeita Web API Key no lugar de Service Account JSON', () => {
  const prevUseMemory = process.env.USE_MEMORY_DB;
  const prevCreds = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  try {
    process.env.USE_MEMORY_DB = 'false';
    process.env.GOOGLE_APPLICATION_CREDENTIALS = 'AIzaSyFakeKeyForTest';

    assert.throws(
      () => initFirebase(),
      /GOOGLE_APPLICATION_CREDENTIALS contém uma Web API Key/
    );
  } finally {
    process.env.USE_MEMORY_DB = prevUseMemory;
    if (prevCreds === undefined) {
      delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    } else {
      process.env.GOOGLE_APPLICATION_CREDENTIALS = prevCreds;
    }
    initFirebase();
  }
});
