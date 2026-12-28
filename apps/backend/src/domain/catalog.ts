import { isDeepStrictEqual } from 'node:util';
import type { Catalog, Network, Route } from '@fleet-manager/contracts';

export class CatalogConflict extends Error {}
export class ItemNotFound extends Error {}

function unique<T>(items: T[], key: (item: T) => string, field: string) {
  const keys = new Set<string>();
  for (const item of items) {
    const value = key(item);
    if (keys.has(value)) throw new CatalogConflict(`Duplicate ${field}: ${value}`);
    keys.add(value);
  }
}

function requireReference(ids: Set<string>, id: string, field: string) {
  if (!ids.has(id)) throw new CatalogConflict(`Unknown ${field}: ${id}`);
}

export function networkKey(network: Pick<Network, 'airlineId' | 'name'>): string {
  return JSON.stringify([network.airlineId, network.name.normalize().toLowerCase()]);
}

export function validateCatalog(catalog: Catalog): void {
  for (const { entity, items } of Object.values(catalog)) {
    unique<{ id: string }>(items, (item) => item.id, `${entity}.id`);
  }

  const { airlines, aircraftTypes, networks, airframes, routes } = catalog;
  unique(airlines.items, (a) => a.icaoCode, 'airlines.icaoCode');
  unique(aircraftTypes.items, (a) => a.icaoCode, 'aircraftTypes.icaoCode');
  unique(airframes.items, (a) => a.registration.toUpperCase(), 'airframes.registration');
  unique(networks.items, networkKey, 'networks.name');

  const airlineIds = new Set(airlines.items.map((a) => a.id));
  const typeIds = new Set(aircraftTypes.items.map((a) => a.id));
  const networkTypes = new Map(networks.items.map((n) => [n.id, new Set(n.aircraftTypeIds)]));

  for (const network of networks.items) {
    requireReference(airlineIds, network.airlineId, 'networks.airlineId');
    for (const id of network.aircraftTypeIds)
      requireReference(typeIds, id, 'networks.aircraftTypeId');
  }
  for (const frame of airframes.items) {
    requireReference(airlineIds, frame.airlineId, 'airframes.airlineId');
    requireReference(typeIds, frame.aircraftTypeId, 'airframes.aircraftTypeId');
  }

  const pairs = new Map<string, Route[]>();
  for (const route of routes.items) {
    const allowed = networkTypes.get(route.networkId);
    if (!allowed) throw new CatalogConflict(`Unknown networkId: ${route.networkId}`);
    for (const id of route.aircraftTypeIds ?? []) {
      if (!allowed.has(id))
        throw new CatalogConflict(`Type ${id} is not allowed on network ${route.networkId}`);
    }
    if (route.routePairId) {
      const pair = pairs.get(route.routePairId) ?? [];
      const [first] = pair;
      if (
        first &&
        (pair.length === 2 ||
          first.networkId !== route.networkId ||
          first.departureIcao !== route.arrivalIcao ||
          first.arrivalIcao !== route.departureIcao)
      ) {
        throw new CatalogConflict(`Invalid return pair: ${route.routePairId}`);
      }
      pair.push(route);
      pairs.set(route.routePairId, pair);
    }
  }
}

type CatalogItem = Catalog[keyof Catalog]['items'][number];

export function sectorKey(route: Omit<Route, 'id'>): string {
  return JSON.stringify([
    route.networkId,
    route.departureIcao,
    route.arrivalIcao,
    route.flightNumber,
  ]);
}

export function mergeItems(items: CatalogItem[], incoming: CatalogItem[]): boolean {
  const existing = new Map(items.map((item) => [item.id, item]));
  const sectors = new Set(items.filter((item) => 'flightNumber' in item).map(sectorKey));
  const initialSize = items.length;

  for (const item of incoming) {
    const previous = existing.get(item.id);

    if (previous) {
      if (!isDeepStrictEqual(previous, item))
        throw new CatalogConflict(`Conflicting identifier: ${item.id}`);

      continue;
    }

    if ('flightNumber' in item) {
      const key = sectorKey(item);
      if (sectors.has(key)) throw new CatalogConflict('Duplicate route');

      sectors.add(key);
    }

    items.push(item);
    existing.set(item.id, item);
  }

  return items.length !== initialSize;
}
