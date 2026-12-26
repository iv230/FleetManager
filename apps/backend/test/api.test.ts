import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { helloResponseSchema } from '@fleet-manager/contracts';
import { startServer } from '../src/app.ts';

test('local HTTP API', async (t) => {
  const server = startServer(0);
  t.after(() => {
    server.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  assert.equal(address.address, '127.0.0.1');
  const url = `http://127.0.0.1:${address.port}/api/hello`;

  await t.test('returns a valid greeting for the frontend', async () => {
    const response = await fetch(url, { headers: { Origin: 'http://127.0.0.1:4200' } });
    assert.equal(response.status, 200);
    assert.deepEqual(helloResponseSchema.parse(await response.json()), { message: 'Hello World!' });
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
