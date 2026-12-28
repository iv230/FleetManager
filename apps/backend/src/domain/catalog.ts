import type { Catalog, Route } from '@fleet-manager/contracts';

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

export function validateCatalog(catalog: Catalog): void {
  for (const { entity, items } of Object.values(catalog)) {
    unique<{ id: string }>(items, (item) => item.id, `${entity}.id`);
  }

  const { airports, airlines, aircraftTypes, networks, airframes, routes } = catalog;
  unique(airports.items, (a) => a.icaoCode, 'airports.icaoCode');
  unique(airlines.items, (a) => a.icaoCode, 'airlines.icaoCode');
  unique(aircraftTypes.items, (a) => a.icaoCode, 'aircraftTypes.icaoCode');
  unique(airframes.items, (a) => a.registration.toUpperCase(), 'airframes.registration');
  unique(
    networks.items,
    (n) => `${n.airlineId}:${n.name.normalize().toLowerCase()}`,
    'networks.name',
  );

  const airportIds = new Set(airports.items.map((a) => a.id));
  const airlineIds = new Set(airlines.items.map((a) => a.id));
  const typeIds = new Set(aircraftTypes.items.map((a) => a.id));
  const networkTypes = new Map(networks.items.map((n) => [n.id, new Set(n.aircraftTypeIds)]));

  for (const airline of airlines.items) {
    for (const id of airline.baseAirportIds) requireReference(airportIds, id, 'baseAirportId');
  }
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
    requireReference(airportIds, route.departureAirportId, 'departureAirportId');
    requireReference(airportIds, route.arrivalAirportId, 'arrivalAirportId');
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
          first.departureAirportId !== route.arrivalAirportId ||
          first.arrivalAirportId !== route.departureAirportId)
      ) {
        throw new CatalogConflict(`Invalid return pair: ${route.routePairId}`);
      }
      pair.push(route);
      pairs.set(route.routePairId, pair);
    }
  }
}
