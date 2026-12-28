import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { settingsPath } from '@fleet-manager/contracts';
import { startServer } from '../src/app.ts';

async function setup(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'fleet-settings-'));
  const server = startServer(0, join(directory, 'web'), directory);
  t.after(async () => {
    server.close();
    await rm(directory, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}`;
  const url = origin + settingsPath;
  const headers = { origin, 'content-type': 'application/json', 'accept-language': 'fr-FR' };
  const get = () => fetch(url, { headers });
  const put = (body: unknown) => fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
  const start = () => fetch(origin, { redirect: 'manual', headers });
  return { file: join(directory, 'settings.json'), get, put, start, url };
}

test('defaults to the system theme and negotiated language without writing a file', async (t) => {
  const { get, file, start } = await setup(t);
  const response = await get();
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    theme: 'system',
    language: 'auto',
    resolvedLanguage: 'fr',
  });
  assert.equal((await start()).headers.get('location'), '/fr/');
  await assert.rejects(readFile(file), { code: 'ENOENT' });
});

test('saves just the preferences, overrides the startup locale and restores automatic selection', async (t) => {
  const { get, put, start, file } = await setup(t);
  const settings = { language: 'en', theme: 'dark' };
  const saved = await put(settings);
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { ...settings, resolvedLanguage: 'en' });
  assert.deepEqual(await (await get()).json(), { ...settings, resolvedLanguage: 'en' });
  assert.equal((await start()).headers.get('location'), '/en/');
  const original = await readFile(file, 'utf8');
  assert.deepEqual(JSON.parse(original), { schemaVersion: 1, ...settings });
  await put({ language: 'auto', theme: 'light' });
  assert.equal((await start()).headers.get('location'), '/fr/');
  assert.equal(await readFile(`${file}.bak`, 'utf8'), original);
});

test('rejects foreign writes, unknown options and extra properties before creating settings', async (t) => {
  const { put, url, file } = await setup(t);
  const valid = { theme: 'dark', language: 'en' };
  const denied = await fetch(url, {
    method: 'PUT',
    headers: { origin: 'https://example.org', 'content-type': 'application/json' },
    body: JSON.stringify(valid),
  });
  assert.equal(denied.status, 403);
  for (const settings of [
    {},
    { ...valid, language: 'de' },
    { ...valid, theme: 'blue' },
    { ...valid, path: 'other' },
  ]) {
    assert.equal((await put(settings)).status, 400);
  }
  assert.equal((await fetch(`${url}?path=other`)).status, 400);
  await assert.rejects(readFile(file), { code: 'ENOENT' });
});

test('keeps startup available and protects an invalid or unsupported settings document', async (t) => {
  const { get, put, start, file } = await setup(t);
  for (const invalid of ['{', '{"schemaVersion":2,"language":"en","theme":"dark"}']) {
    await writeFile(file, invalid);
    assert.equal((await start()).headers.get('location'), '/fr/');
    assert.equal((await get()).status, 409);
    assert.equal((await put({ language: 'fr', theme: 'light' })).status, 409);
    assert.equal(await readFile(file, 'utf8'), invalid);
  }
});
