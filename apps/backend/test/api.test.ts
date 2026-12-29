import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { startServer } from '../src/app.ts';

test('local HTTP API', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'fleet-api-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const server = startServer(0, undefined, directory);
  t.after(() => {
    server.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  assert.equal(address.address, '127.0.0.1');
  const url = `http://127.0.0.1:${address.port}/api/settings`;

  await t.test('retired endpoints return 404 and leave legacy data intact', async () => {
    const file = join(directory, 'demo-icao.json');
    const original = JSON.stringify({ schemaVersion: 1, icaoCode: 'LFMN' });
    await writeFile(file, original);
    const origin = new URL(url).origin;
    for (const path of ['/api/hello', '/api/hello/icao']) {
      assert.equal((await fetch(origin + path)).status, 404);
    }
    const response = await fetch(`${origin}/api/hello/icao`, {
      method: 'PUT',
      headers: { Origin: 'http://127.0.0.1:4200', 'Content-Type': 'application/json' },
      body: JSON.stringify({ icaoCode: 'LFPG' }),
    });
    assert.equal(response.status, 404);
    assert.equal(await readFile(file, 'utf8'), original);
  });

  await t.test('rejects foreign origins', async () => {
    const response = await fetch(url, { headers: { Origin: 'https://example.org' } });
    assert.equal(response.status, 403);
    assert.equal(response.headers.has('access-control-allow-origin'), false);
  });

  await t.test('rejects unexpected parameters and unknown resources', async () => {
    const response = await fetch(`${url}?name=pilot`);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'No parameters expected' });
    assert.equal((await fetch(`${url}/unknown`)).status, 404);
  });
});

test('desktop mode serves the two builds and API on the same loopback port', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'fleet-manager-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const language of ['en', 'fr']) {
    await mkdir(join(root, language));
    await writeFile(join(root, language, 'index.html'), language);
  }

  const server = startServer(0, root, join(root, 'test-data'));
  t.after(() => {
    server.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  assert.equal(address.address, '127.0.0.1');
  const origin = `http://127.0.0.1:${address.port}`;

  for (const [locale, expected] of [
    ['fr-FR', 'fr'],
    ['en-US', 'en'],
    ['de', 'en'],
  ] as const) {
    const page = await fetch(origin, { headers: { 'Accept-Language': locale } });
    assert.equal(page.url, `${origin}/${expected}/`);
    assert.equal(await page.text(), expected);
  }

  for (const path of ['en/dispatch', 'fr/edit', 'en/view', 'fr/hello-world']) {
    const page = await fetch(`${origin}/${path}`, { headers: { accept: 'text/html' } });
    assert.equal(await page.text(), path.slice(0, 2));
  }
  assert.equal((await fetch(`${origin}/fr/missing.js`)).status, 404);
  assert.equal((await fetch(`${origin}/api/missing`)).status, 404);

  const url = `${origin}/api/airlines`;
  const response = await fetch(url, { headers: { Origin: origin } });
  assert.deepEqual(await response.json(), []);
  const denied = await fetch(url, { headers: { Origin: 'http://127.0.0.1:4200' } });
  assert.equal(denied.status, 403);
  assert.equal((await fetch(`${origin}/server.cjs`)).status, 404);
});
