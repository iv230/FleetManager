import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aircraftSchema,
  airlineSchema,
  airportSchema,
  helloResponseSchema,
  routeSchema,
} from '../src/index.ts';

test('a greeting requires a non-empty message and no extra fields', () => {
  const valid = { message: 'Hello World!' };
  assert.deepEqual(helloResponseSchema.parse(valid), valid);
  for (const invalid of [null, {}, { message: '' }, { message: 42 }, { ...valid, extra: true }]) {
    assert.equal(helloResponseSchema.safeParse(invalid).success, false);
  }
});

test('catalog models accept the documented fields and reject unexpected ones', () => {
  const airport = { id: 'a', icaoCode: 'LFMN', name: 'Nice' };
  const airline = { id: 'b', code: 'AFR', name: 'Air France', baseAirportIds: ['a'] };
  const aircraft = { id: 'c', airlineId: 'b', aircraftType: 'A320', registration: 'F-TEST' };
  assert.deepEqual(airportSchema.parse(airport), airport);
  assert.deepEqual(airlineSchema.parse(airline), airline);
  assert.deepEqual(aircraftSchema.parse(aircraft), aircraft);
  assert.equal(airportSchema.safeParse({ ...airport, inNetwork: true }).success, false);
});

test('flight numbers are strings and retain leading zeros', () => {
  const route = {
    id: 'r',
    airlineId: 'b',
    departureAirportId: 'a',
    arrivalAirportId: 'd',
    flightNumber: '0012',
  };
  assert.equal(routeSchema.parse(route).flightNumber, '0012');
  assert.equal(routeSchema.safeParse({ ...route, flightNumber: 12 }).success, false);
});
