import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { icaoTestPath } from '@fleet-manager/contracts';
import { startServer } from '../src/app.ts';
import { IcaoTestStore } from '../src/infrastructure/persistence/json/icao-test-store.ts';

async function setup(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'fleet-demo-'));
  const directory = join(root, 'FleetManager');
  const file = join(directory, 'demo-icao.json');
  const server = startServer(0, join(root, 'web'), directory);
  t.after(async () => {
    server.close();
    await rm(root, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}`;
  const url = origin + icaoTestPath;

  function put(body: string, headers = { origin, 'content-type': 'application/json' }) {
    return fetch(url, { method: 'PUT', headers, body });
  }

  return { directory, file, origin, url, put };
}

test('reads the file on every GET and backs up the previous contents before replacing them', async (t) => {
  const { directory, file, url, put } = await setup(t);
  const empty = await fetch(url);
  assert.equal(empty.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await empty.json(), { icaoCode: null });
  await assert.rejects(readdir(directory), { code: 'ENOENT' });

  const saved = await put('{"icaoCode":"lfmn"}');
  assert.equal(saved.status, 204);
  assert.equal(await saved.text(), '');
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), {
    schemaVersion: 1,
    icaoCode: 'LFMN',
  });
  assert.deepEqual(await (await fetch(url)).json(), { icaoCode: 'LFMN' });

  const edited = '{"schemaVersion":1,"icaoCode":"LFKJ"}';
  await writeFile(file, edited);
  assert.deepEqual(await (await fetch(url)).json(), { icaoCode: 'LFKJ' });
  assert.equal((await put('{"icaoCode":"EDDP"}')).status, 204);
  assert.equal(await readFile(`${file}.bak`, 'utf8'), edited);
  assert.deepEqual(await (await fetch(url)).json(), { icaoCode: 'EDDP' });
  assert.deepEqual((await readdir(directory)).sort(), ['demo-icao.json', 'demo-icao.json.bak']);
});

test('rejects invalid requests without touching the disk', async (t) => {
  const { directory, url, origin, put } = await setup(t);
  const body = '{"icaoCode":"LFMN"}';
  for (const invalid of ['{', '{}', '{"icaoCode":"AB12"}', '{"icaoCode":"LFPG","path":"other"}']) {
    assert.equal((await put(invalid)).status, 400);
  }
  assert.equal((await fetch(`${url}?path=other`)).status, 400);
  assert.equal((await put('x'.repeat(1025))).status, 413);
  assert.equal((await put(body, { origin, 'content-type': 'text/plain' })).status, 415);
  assert.equal(
    (await put(body, { origin: 'https://example.org', 'content-type': 'application/json' })).status,
    403,
  );
  assert.equal((await fetch(url, { method: 'PUT', body })).status, 403);
  await assert.rejects(readdir(directory), { code: 'ENOENT' });
});

test('preserves malformed and unsupported documents on read and write', async (t) => {
  const { directory, file, url, put } = await setup(t);
  await mkdir(directory);
  for (const invalid of [
    '{',
    '{"schemaVersion":2,"icaoCode":"LFMN"}',
    '{"schemaVersion":1,"icaoCode":"A123"}',
  ]) {
    await writeFile(file, invalid);
    assert.equal((await fetch(url)).status, 409);
    assert.equal((await put('{"icaoCode":"LFPG"}')).status, 409);
    assert.equal(await readFile(file, 'utf8'), invalid);
    assert.deepEqual(await readdir(directory), ['demo-icao.json']);
  }
});

test('a failed backup preserves the original and allows a retry', async (t) => {
  const { directory, file, put } = await setup(t);
  await put('{"icaoCode":"LFMN"}');
  const original = await readFile(file, 'utf8');
  await mkdir(`${file}.bak`);
  const failure = await put('{"icaoCode":"LFPG"}');
  assert.equal(failure.status, 500);
  assert.equal((await failure.text()).includes(directory), false);
  assert.equal(await readFile(file, 'utf8'), original);
  await assert.rejects(readFile(`${file}.tmp`), { code: 'ENOENT' });
  await rm(`${file}.bak`, { recursive: true });
  assert.equal((await put('{"icaoCode":"LFPG"}')).status, 204);
});

test('serializes concurrent writes and retains the preceding version', async (t) => {
  const { directory, file } = await setup(t);
  const store = new IcaoTestStore(directory);
  await Promise.all(['LFMN', 'LFPG', 'EDDP'].map((icaoCode) => store.save({ icaoCode })));
  assert.equal(await store.read(), 'EDDP');
  assert.equal(JSON.parse(await readFile(`${file}.bak`, 'utf8')).icaoCode, 'LFPG');
});
