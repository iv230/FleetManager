import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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
    if (status === 201 && !Array.isArray(result))
      assert.equal(response.headers.get('location'), `/api/${path}/${result.id}`);
    return result;
  }
  const create = (path: string, body: unknown) => request(path, 'POST', body, 201);
  return { request, create, url, data: join(directory, 'data') };
}

const firstType = { icaoCode: 'A319', name: 'A319' };
const secondType = { icaoCode: 'A321', name: 'A321' };
const type = { icaoCode: 'A320', name: 'Airbus A320' };
const airline = { icaoCode: 'AFR', name: 'Air France', baseIcaos: [] };

test('five independent collections support CRUD and versioned round trips', async (t) => {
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
    assert.deepEqual(document, {
      schemaVersion: ['airlines', 'routes'].includes(entity) ? 2 : 1,
      entity,
      items: [{ ...updated, id }],
    });
    await request(`${path}/import`, 'PUT', document, 204);
    assert.deepEqual(await request(path), document.items);
    return id;
  }
  await request('airports', 'GET', undefined, 404);
  const departureIcao = 'LFMN';
  const airlineId = await check('airlines', airline, { baseIcaos: [departureIcao] });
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
    { networkId, departureIcao, arrivalIcao: 'LFPG', flightNumber: '0012' },
    { aircraftTypeIds: [aircraftTypeId] },
  );
  for (const path of paths) {
    await request(path, 'DELETE', undefined, 204);
    await request(path, 'GET', undefined, 404);
    await request(path, 'DELETE', undefined, 404);
  }
});

test('references, fleet restrictions and return pairs stay consistent across writes', async (t) => {
  const { request, create } = await setup(t);
  const company = await create('airlines', { ...airline, baseIcaos: ['LFMN'] });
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
    departureIcao: 'LFMN',
    arrivalIcao: 'LFPG',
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
    departureIcao: 'LFPG',
    arrivalIcao: 'LFMN',
    flightNumber: '0013',
  });
  await request('routes', 'POST', sector, 409);
  await request(
    'aircraft-types/import',
    'PUT',
    { entity: 'aircraftTypes', schemaVersion: 1, items: [] },
    204,
  );
  assert.equal((await request('aircraft-types')).length, 2);
  assert.equal((await request('routes')).length, 2);
});

test('imports add new items only after full validation and keep a backup', async (t) => {
  const { request, create, data } = await setup(t);
  const first = await create('aircraft-types', firstType);
  const original = await request('aircraft-types/export');
  for (const patch of [
    { entity: 'routes' },
    { schemaVersion: 2 },
    { items: [first, secondType] },
  ]) {
    await request('aircraft-types/import', 'PUT', { ...original, ...patch }, 400);
  }
  await request(
    'aircraft-types/import',
    'PUT',
    { ...original, items: [first, { ...secondType, id: first.id }] },
    409,
  );
  assert.deepEqual(await request('aircraft-types/export'), original);
  const merged = { ...original, items: [first, { ...secondType, id: 'second' }] };
  await request('aircraft-types/import', 'PUT', { ...merged, items: merged.items.slice(1) }, 204);
  await request('aircraft-types/import', 'PUT', merged, 204);
  await request(
    'aircraft-types/import',
    'PUT',
    {
      ...merged,
      items: [
        { ...type, id: 'new' },
        { ...firstType, id: 'other' },
      ],
    },
    409,
  );
  assert.deepEqual(await request('aircraft-types/export'), merged);
  assert.deepEqual(
    JSON.parse(await readFile(join(data, 'aircraft-types.json.bak'), 'utf8')),
    original,
  );
});

test('concurrent writes are serialized and locked or invalid files are protected', async (t) => {
  const { request, create, data } = await setup(t);
  await Promise.all([create('aircraft-types', firstType), create('aircraft-types', secondType)]);
  assert.equal((await request('aircraft-types')).length, 2);
  await request('aircraft-types', 'POST', firstType, 409);
  const lock = join(data, 'catalog.lock');
  await writeFile(lock, '');
  await request('airlines', 'POST', airline, 409);
  await rm(lock);
  const file = join(data, 'aircraft-types.json');
  await writeFile(file, 'broken');
  await request('aircraft-types', 'GET', undefined, 409);
  await request('airlines', 'POST', airline, 409);
  assert.equal(await readFile(file, 'utf8'), 'broken');
  assert.deepEqual(await request('airlines'), []);
});

test('writes require a trusted origin and strict JSON input', async (t) => {
  const { request, url } = await setup(t);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    assert.equal((await fetch(`${url}aircraft-types`, { method })).status, 403);
    assert.equal(
      (await fetch(`${url}aircraft-types`, { method, headers: { origin: 'https://example.org' } }))
        .status,
      403,
    );
  }
  await request('aircraft-types', 'POST', { ...firstType, id: 'external' }, 400);
  await request('aircraft-types', 'POST', { ...firstType, inNetwork: true }, 400);
  await request('aircraft-types', 'POST', { ...firstType, name: 'x'.repeat(65536) }, 413);
  await request('aircraft-types/missing', 'PUT', firstType, 404);
  await request('aircraft-types?file=custom', 'GET', undefined, 400);
  assert.deepEqual(await request('aircraft-types'), []);
});

test('creates both directions atomically and rejects a conflicting pair', async (t) => {
  const { request, create } = await setup(t);
  const { id: airlineId } = await create('airlines', airline);
  const { id: networkId } = await create('networks', {
    airlineId,
    name: 'Regional',
    aircraftTypeIds: [],
  });
  const body = {
    networkId,
    departureIcao: 'LFMN',
    arrivalIcao: 'LFPG',
    flightNumber: '0099',
    returnFlightNumber: '0123',
    routePairId: 'AFR-LFMN-LFPG',
  };

  await request('routes/pair', 'POST', { ...body, returnFlightNumber: '' }, 400);
  assert.deepEqual(await request('routes'), []);
  const pair = await request('routes/pair', 'POST', body, 201);
  assert.equal(pair.length, 2);
  assert.equal(pair[1].departureIcao, 'LFPG');
  assert.equal(pair[1].arrivalIcao, 'LFMN');
  assert.equal(pair[1].flightNumber, '0123');
  assert.notEqual(pair[0].id, pair[1].id);
  await request('routes/pair', 'POST', body, 409);
  await request(
    'routes/import',
    'PUT',
    {
      schemaVersion: 2,
      entity: 'routes',
      items: [{ ...pair[0], id: 'copy', routePairId: undefined }],
    },
    409,
  );
  assert.deepEqual(await request('routes'), pair);
});

test('migrates legacy references in memory, backing up v1 only when saved', async (t) => {
  const { request, data } = await setup(t);
  await mkdir(data, { recursive: true });
  const file = join(data, 'airlines.json');
  const original = JSON.stringify({
    entity: 'airlines',
    schemaVersion: 1,
    items: [{ id: 'afr', icaoCode: 'AFR', name: 'Air France', baseAirportIds: ['nice'] }],
  });
  await writeFile(file, original);
  await request('airlines', 'GET', undefined, 409);
  await writeFile(
    join(data, 'airports.json'),
    JSON.stringify({
      entity: 'airports',
      schemaVersion: 1,
      items: [
        { id: 'nice', icaoCode: 'LFMN' },
        { id: 'paris', icaoCode: 'LFPG' },
      ],
    }),
  );
  await writeFile(
    join(data, 'routes.json'),
    JSON.stringify({
      entity: 'routes',
      schemaVersion: 1,
      items: [
        {
          id: 'r',
          networkId: 'n',
          flightNumber: '001',
          departureAirportId: 'nice',
          arrivalAirportId: 'paris',
        },
      ],
    }),
  );
  await writeFile(
    join(data, 'networks.json'),
    JSON.stringify({
      entity: 'networks',
      schemaVersion: 1,
      items: [{ id: 'n', airlineId: 'afr', name: 'VIP', aircraftTypeIds: [] }],
    }),
  );

  assert.equal((await request('routes'))[0].arrivalIcao, 'LFPG');
  assert.deepEqual((await request('airlines'))[0].baseIcaos, ['LFMN']);
  assert.equal(await readFile(file, 'utf8'), original);
  await request('airlines/afr', 'PUT', { ...airline, baseIcaos: ['LFMN', 'LFPG'] });
  assert.equal(await readFile(`${file}.bak`, 'utf8'), original);
  assert.equal(JSON.parse(await readFile(file, 'utf8')).schemaVersion, 2);
});
