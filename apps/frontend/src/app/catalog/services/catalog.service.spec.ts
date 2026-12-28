import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Catalog, CatalogInput } from '@fleet-manager/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AircraftTypeService } from './aircraft-type.service';
import { AirframeService } from './airframe.service';
import { AirlineService } from './airline.service';
import { AirportService } from './airport.service';
import type { CatalogService } from './catalog.service';
import { NetworkService } from './network.service';
import { RouteService } from './route.service';

let http: HttpTestingController;

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  http = TestBed.inject(HttpTestingController);
});

afterEach(() => http.verify());

function checkResource<K extends keyof Catalog>(
  token: Type<CatalogService<K>>,
  entity: K,
  url: string,
  input: CatalogInput<Catalog[K]['items'][number]>,
) {
  describe(token.name, () => {
    const item = { ...input, id: 'one' };
    const document = { schemaVersion: 1, entity, items: [item] };
    const itemUrl = `${url}/one`;

    it('sends CRUD requests only on subscription and emits validated responses', () => {
      const service = TestBed.inject(token);
      const list = service.list();
      const get = service.get(item.id);
      const create = service.create(input);
      const update = service.update(item.id, input);
      const remove = service.delete(item.id);
      http.expectNone(() => true);

      const next = vi.fn();
      list.subscribe(next);
      http.expectOne({ method: 'GET', url }).flush([item]);
      get.subscribe(next);
      http.expectOne({ method: 'GET', url: itemUrl }).flush(item);
      create.subscribe(next);
      const post = http.expectOne({ method: 'POST', url });
      expect(post.request.body).toEqual(input);
      post.flush(item, { status: 201, statusText: 'Created' });
      update.subscribe(next);
      const put = http.expectOne({ method: 'PUT', url: itemUrl });
      expect(put.request.body).toEqual(input);
      put.flush(item);
      remove.subscribe(next);
      http
        .expectOne({ method: 'DELETE', url: itemUrl })
        .flush(null, { status: 204, statusText: 'No Content' });
      expect(next.mock.calls).toEqual([[[item]], [item], [item], [item], [undefined]]);
    });

    it('round-trips the versioned document and rejects an invalid import before sending', () => {
      const service = TestBed.inject(token);
      const next = vi.fn();
      const error = vi.fn();
      service.exportJson().subscribe(next);
      http.expectOne({ method: 'GET', url: `${url}/export` }).flush(document);
      expect(next).toHaveBeenCalledWith(document);
      service.importJson(document).subscribe(next);
      const put = http.expectOne({ method: 'PUT', url: `${url}/import` });
      expect(put.request.body).toEqual(document);
      put.flush(null, { status: 204, statusText: 'No Content' });
      expect(next).toHaveBeenLastCalledWith(undefined);
      service.importJson({ ...document, schemaVersion: 2 }).subscribe({ error });
      expect(error).toHaveBeenCalledOnce();
    });
  });
}

checkResource(AirportService, 'airports', '/api/airports', { icaoCode: 'LFMN', name: 'Nice' });
checkResource(AirlineService, 'airlines', '/api/airlines', {
  icaoCode: 'AFR',
  name: 'Air France',
  baseAirportIds: ['nice'],
});
checkResource(AircraftTypeService, 'aircraftTypes', '/api/aircraft-types', {
  icaoCode: 'A320',
  name: 'Airbus A320',
});
checkResource(NetworkService, 'networks', '/api/networks', {
  airlineId: 'afr',
  name: 'Cargo',
  aircraftTypeIds: ['type'],
});
checkResource(AirframeService, 'airframes', '/api/airframes', {
  airlineId: 'afr',
  aircraftTypeId: 'type',
  registration: 'F-TEST',
  simBriefAirframeId: '0042',
});
checkResource(RouteService, 'routes', '/api/routes', {
  networkId: 'network',
  departureAirportId: 'nice',
  arrivalAirportId: 'paris',
  flightNumber: '0012',
});

it('rejects invalid responses and identifiers through the observable error channel', () => {
  const service = TestBed.inject(AirportService);
  const next = vi.fn();
  const error = vi.fn();
  service.get('../airlines').subscribe({ next, error });
  service.update('import', { icaoCode: 'LFMN', name: 'Nice' }).subscribe({ next, error });
  http.expectNone(() => true);
  service.list().subscribe({ next, error });
  http.expectOne('/api/airports').flush([{ id: 'one' }]);
  service.get('one').subscribe({ next, error });
  http.expectOne('/api/airports/one').flush({ id: 'two', name: 'Nice', icaoCode: 'LFMN' });
  service.exportJson().subscribe({ next, error });
  http.expectOne('/api/airports/export').flush({ entity: 'routes', schemaVersion: 1, items: [] });
  service.delete('one').subscribe({ next, error });
  http.expectOne('/api/airports/one').flush({});
  expect(next).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledTimes(6);
});

it('propagates conflicts and cancels pending requests on unsubscribe', () => {
  const service = TestBed.inject(AirportService);
  const error = vi.fn();
  service.delete('one').subscribe({ error });
  const body = { error: 'Airport in use' };
  http.expectOne('/api/airports/one').flush(body, { status: 409, statusText: 'Conflict' });
  expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 409, error: body }));
  const subscription = service.list().subscribe();
  const pending = http.expectOne('/api/airports');
  subscription.unsubscribe();
  expect(pending.cancelled).toBe(true);
});
