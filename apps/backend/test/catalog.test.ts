import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { startServer } from '../src/app.ts';

async function setup(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'fleet-catalog-'));
  const server = startServer(0, undefined, directory);
  t.after(async () => {
    server.close();
    await rm(directory, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/`;
  async function request(path: string, method = 'GET', body?: unknown, status = 200) {
    const response = await fetch(url + path, {
      method,
      headers: { origin: 'http://127.0.0.1:4200', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = response.status === 204 ? null : await response.json();
    assert.equal(response.status, status, `${method} ${path} ${JSON.stringify(result)}`);
    if (status === 201) assert.equal(response.headers.get('location'), `/api/${path}/${result.id}`);
    return result;
  }
  const create = (path: string, body: unknown) => request(path, 'POST', body, 201);
  return { request, create, url, data: join(directory, 'data') };
}

const nice = { icaoCode: 'LFMN', name: 'Nice' };
const paris = { icaoCode: 'LFPG', name: 'Paris' };
const type = { icaoCode: 'A320', name: 'Airbus A320' };
const airline = { icaoCode: 'AFR', name: 'Air France', baseAirportIds: [] };

test('six independent collections support CRUD and versioned round trips', async (t) => {
  const { request, create } = await setup(t);
  const paths: string[] = [];
  async function check(path: string, body: object, patch: object, entity = path) {
    assert.deepEqual(await request(path), []);
    const { id } = await create(path, body);
    const itemPath = `${path}/${id}`;
    paths.unshift(itemPath);
    assert.deepEqual(await request(itemPath), { id, ...body });
    const updated = { ...body, ...patch };
    assert.deepEqual(await request(itemPath, 'PUT', updated), { id, ...updated });
    const document = await request(`${path}/export`);
    assert.deepEqual(document, { schemaVersion: 1, entity, items: [{ ...updated, id }] });
    await request(`${path}/import`, 'PUT', document, 204);
    assert.deepEqual(await request(path), document.items);
    return id;
  }
  const departureAirportId = await check('airports', nice, { country: 'France' });
  const arrival = await create('airports', paris);
  const airlineId = await check('airlines', airline, { baseAirportIds: [departureAirportId] });
  const aircraftTypeId = await check('aircraft-types', type, { name: 'A320' }, 'aircraftTypes');
  const networkId = await check(
    'networks',
    { airlineId, name: 'VIP', aircraftTypeIds: [] },
    { aircraftTypeIds: [aircraftTypeId] },
  );
  await check(
    'airframes',
    { airlineId, aircraftTypeId, registration: 'F-TEST' },
    { simBriefAirframeId: '00042' },
  );
  await check(
    'routes',
    { networkId, departureAirportId, arrivalAirportId: arrival.id, flightNumber: '0012' },
    { aircraftTypeIds: [aircraftTypeId] },
  );
  await request(`airports/${arrival.id}`, 'DELETE', undefined, 409);
  for (const path of paths) {
    await request(path, 'DELETE', undefined, 204);
    await request(path, 'GET', undefined, 404);
    await request(path, 'DELETE', undefined, 404);
  }
});

test('references, fleet restrictions and return pairs stay consistent across writes', async (t) => {
  const { request, create } = await setup(t);
  const a = await create('airports', nice);
  const b = await create('airports', paris);
  const company = await create('airlines', { ...airline, baseAirportIds: [a.id] });
  await request(`airports/${a.id}`, 'DELETE', undefined, 409);
  const plane = await create('aircraft-types', type);
  const network = { airlineId: company.id, name: 'Cargo', aircraftTypeIds: [plane.id] };
  const { id: networkId } = await create('networks', network);
  await request('networks', 'POST', { ...network, name: 'cargo' }, 409);
  const other = await create('airlines', { ...airline, icaoCode: 'TVF' });
  await create('networks', { ...network, airlineId: other.id });
  const frame = { airlineId: company.id, registration: 'F-TEST', aircraftTypeId: plane.id };
  await request('airframes', 'POST', { ...frame, aircraftTypeId: 'unknown' }, 409);
  await create('airframes', frame);
  await request('airframes', 'POST', { ...frame, registration: 'f-test' }, 409);
  const sector = {
    networkId,
    departureAirportId: a.id,
    arrivalAirportId: b.id,
    flightNumber: '0012',
    routePairId: 'pair',
    aircraftTypeIds: [plane.id],
  };
  const second = await create('aircraft-types', { ...type, icaoCode: 'A321' });
  await request('routes', 'POST', { ...sector, aircraftTypeIds: [second.id] }, 409);
  await create('routes', sector);
  await request(`networks/${networkId}`, 'PUT', { ...network, aircraftTypeIds: [] }, 409);
  await request('routes', 'POST', { ...sector, flightNumber: '0013' }, 409);
  await create('routes', {
    ...sector,
    departureAirportId: b.id,
    arrivalAirportId: a.id,
    flightNumber: '0013',
  });
  await request('routes', 'POST', sector, 409);
  await request(
    'aircraft-types/import',
    'PUT',
    { entity: 'aircraftTypes', schemaVersion: 1, items: [] },
    409,
  );
  assert.equal((await request('routes')).length, 2);
});

test('imports replace one collection only after full validation and keep a backup', async (t) => {
  const { request, create, data } = await setup(t);
  const first = await create('airports', nice);
  const original = await request('airports/export');
  for (const patch of [{ entity: 'routes' }, { schemaVersion: 2 }, { items: [first, paris] }]) {
    await request('airports/import', 'PUT', { ...original, ...patch }, 400);
  }
  await request(
    'airports/import',
    'PUT',
    { ...original, items: [first, { ...paris, id: first.id }] },
    409,
  );
  assert.deepEqual(await request('airports/export'), original);
  const replacement = { ...original, items: [{ ...paris, id: 'cdg' }] };
  await request('airports/import', 'PUT', replacement, 204);
  assert.deepEqual(await request('airports/export'), replacement);
  assert.deepEqual(JSON.parse(await readFile(join(data, 'airports.json.bak'), 'utf8')), original);
});

test('concurrent writes are serialized and locked or invalid files are protected', async (t) => {
  const { request, create, data } = await setup(t);
  await Promise.all([create('airports', nice), create('airports', paris)]);
  assert.equal((await request('airports')).length, 2);
  await request('airports', 'POST', nice, 409);
  const lock = join(data, 'catalog.lock');
  await writeFile(lock, '');
  await request('airlines', 'POST', airline, 409);
  await rm(lock);
  const file = join(data, 'airports.json');
  await writeFile(file, 'broken');
  await request('airports', 'GET', undefined, 409);
  await request('airlines', 'POST', airline, 409);
  assert.equal(await readFile(file, 'utf8'), 'broken');
  assert.deepEqual(await request('airlines'), []);
});

test('writes require a trusted origin and strict JSON input', async (t) => {
  const { request, url } = await setup(t);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    assert.equal((await fetch(`${url}airports`, { method })).status, 403);
    assert.equal(
      (await fetch(`${url}airports`, { method, headers: { origin: 'https://example.org' } }))
        .status,
      403,
    );
  }
  await request('airports', 'POST', { ...nice, id: 'external' }, 400);
  await request('airports', 'POST', { ...nice, inNetwork: true }, 400);
  await request('airports', 'POST', { ...nice, name: 'x'.repeat(65536) }, 413);
  await request('airports/missing', 'PUT', nice, 404);
  await request('airports?file=custom', 'GET', undefined, 400);
  assert.deepEqual(await request('airports'), []);
});
