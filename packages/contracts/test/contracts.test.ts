import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aircraftTypeSchema,
  airframeSchema,
  networkSchema,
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
  const airline = { id: 'b', icaoCode: 'AFR', name: 'Air France', baseAirportIds: ['a'] };
  const aircraft = { id: 'c', airlineId: 'b', aircraftTypeId: 'type', registration: 'F-TEST' };
  assert.deepEqual(airportSchema.parse(airport), airport);
  assert.deepEqual(airlineSchema.parse(airline), airline);
  assert.deepEqual(airframeSchema.parse(aircraft), aircraft);
  assert.equal(airportSchema.safeParse({ ...airport, inNetwork: true }).success, false);
});

test('flight numbers are strings and retain leading zeros', () => {
  const route = {
    id: 'r',
    networkId: 'network',
    departureAirportId: 'a',
    arrivalAirportId: 'd',
    flightNumber: '0012',
  };
  assert.equal(routeSchema.safeParse({ ...route, aircraftTypeIds: [] }).success, false);
  assert.equal(routeSchema.parse(route).flightNumber, '0012');
  assert.equal(routeSchema.safeParse({ ...route, flightNumber: 12 }).success, false);
});

test('catalog identifiers, codes and references are validated', () => {
  const airline = { id: 'a', icaoCode: 'AFR', name: 'Air France', baseAirportIds: [] };
  airlineSchema.parse(airline);
  for (const patch of [
    { id: 'EXPORT' },
    { id: 'import' },
    { id: '../x' },
    { icaoCode: 'AF' },
    { name: ' ' },
    { baseAirportIds: ['b', 'b'] },
  ]) {
    assert.equal(airlineSchema.safeParse({ ...airline, ...patch }).success, false);
  }
  const type = { id: 't', icaoCode: 'A320', name: 'Airbus A320' };
  aircraftTypeSchema.parse(type);
  assert.equal(aircraftTypeSchema.safeParse({ ...type, icaoCode: 'A-320' }).success, false);
  const network = { id: 'n', airlineId: 'a', name: 'Cargo', aircraftTypeIds: ['t'] };
  networkSchema.parse(network);
  assert.equal(networkSchema.safeParse({ ...network, aircraftTypeIds: ['t', 't'] }).success, false);
});
