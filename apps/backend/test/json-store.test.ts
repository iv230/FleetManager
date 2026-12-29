import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { JsonStore } from '../src/infrastructure/persistence/json/json-store.ts';

async function setup(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'fleet-store-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = new JsonStore(directory, 'value.json', (value) => {
    assert.equal(typeof value, 'string');
    return value;
  });
  return { store, file: join(directory, 'value.json') };
}

test('a failed backup preserves the original and allows a retry', async (t) => {
  const { store, file } = await setup(t);
  await store.save('original');
  await mkdir(`${file}.bak`);
  await assert.rejects(store.save('replacement'));
  assert.equal(await store.read(), 'original');
  await assert.rejects(readFile(`${file}.tmp`), { code: 'ENOENT' });
  await rm(`${file}.bak`, { recursive: true });
  await store.save('replacement');
  assert.equal(await store.read(), 'replacement');
});

test('serializes concurrent writes and retains the preceding version', async (t) => {
  const { store, file } = await setup(t);
  await Promise.all(['first', 'second', 'third'].map((value) => store.save(value)));
  assert.equal(await store.read(), 'third');
  assert.equal(JSON.parse(await readFile(`${file}.bak`, 'utf8')), 'second');
});
