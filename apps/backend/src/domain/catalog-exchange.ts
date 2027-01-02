import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  catalogFileSchema,
  catalogKeys,
  type CatalogFile,
  type Catalog,
  type CatalogInput,
  type PortableCatalog,
} from '@fleet-manager/contracts';
import { CatalogConflict, networkKey, sectorKey, validateCatalog } from './catalog.ts';

type ExchangeFile = PortableCatalog[keyof PortableCatalog];

function lookup<T>(index: Map<string, T>, key: string, context: string): T {
  const match = index.get(key);
  if (match === undefined) throw new CatalogConflict(`${context}: ${key}`);
  return match;
}

export function exportCatalog(catalog: Catalog, entity: keyof Catalog): ExchangeFile {
  const { airlines, aircraftTypes, networks, airframes, routes } = catalog;
  const companies = new Map(airlines.items.map((a) => [a.id, a.icaoCode]));
  const types = new Map(aircraftTypes.items.map((t) => [t.id, t.icaoCode]));
  const airlineCode = (id: string) => lookup(companies, id, 'Unknown airline ID');
  const typeCode = (id: string) => lookup(types, id, 'Unknown aircraft type ID');

  switch (entity) {
    case 'airlines':
      return {
        schemaVersion: 3,
        entity,
        items: airlines.items.map(({ icaoCode, name, baseIcaos }) => ({
          icaoCode,
          name,
          baseIcaos,
        })),
      };
    case 'aircraftTypes':
      return {
        schemaVersion: 3,
        entity,
        items: aircraftTypes.items.map(({ icaoCode, name }) => ({ icaoCode, name })),
      };
    case 'networks':
      return {
        schemaVersion: 3,
        entity,
        items: networks.items.map(({ airlineId, name, aircraftTypeIds }) => ({
          airlineIcao: airlineCode(airlineId),
          name,
          aircraftTypeIcaos: aircraftTypeIds.map(typeCode),
        })),
      };
    case 'airframes':
      return {
        schemaVersion: 3,
        entity,
        items: airframes.items.map(
          ({ airlineId, aircraftTypeId, registration, simBriefAirframeId }) => ({
            airlineIcao: airlineCode(airlineId),
            aircraftTypeIcao: typeCode(aircraftTypeId),
            registration,
            simBriefAirframeId,
          }),
        ),
      };
    case 'routes': {
      const byId = new Map(networks.items.map((n) => [n.id, n]));
      return {
        schemaVersion: 3,
        entity,
        items: routes.items.map(
          ({
            networkId,
            aircraftTypeIds,
            departureIcao,
            arrivalIcao,
            flightNumber,
            routePairId,
          }) => {
            const network = lookup(byId, networkId, 'Unknown network ID');
            return {
              airlineIcao: airlineCode(network.airlineId),
              networkName: network.name,
              departureIcao,
              arrivalIcao,
              flightNumber,
              routePairId,
              aircraftTypeIcaos: aircraftTypeIds?.map(typeCode),
            };
          },
        ),
      };
    }
  }
}

function merge<T extends { id: string }>(
  items: T[],
  incoming: CatalogInput<T>[],
  key: (item: CatalogInput<T>) => string,
  label: (item: CatalogInput<T>) => string,
): boolean {
  const existing = new Map(items.map((item) => [key(item), item]));
  const initialSize = items.length;
  for (const input of incoming) {
    const identity = key(input);
    const previous = existing.get(identity);
    if (previous) {
      if (!isDeepStrictEqual(previous, { ...input, id: previous.id }))
        throw new CatalogConflict(`Conflicting ${label(input)}`);
      continue;
    }
    const item = { ...input, id: randomUUID() } as T;
    items.push(item);
    existing.set(identity, item);
  }
  return items.length !== initialSize;
}

export function importPortable(catalog: Catalog, file: ExchangeFile): boolean {
  const { airlines, aircraftTypes, networks, airframes, routes } = catalog;
  const companies = new Map(airlines.items.map((a) => [a.icaoCode, a.id]));
  const types = new Map(aircraftTypes.items.map((t) => [t.icaoCode, t.id]));
  const airlineId = (code: string, context: string) =>
    lookup(companies, code, `${context}: unknown airline ICAO`);
  const typeId = (code: string, context: string) =>
    lookup(types, code, `${context}: unknown aircraft type ICAO`);

  switch (file.entity) {
    case 'airlines':
      return merge(
        airlines.items,
        file.items,
        (a) => a.icaoCode,
        (a) => `airline ${a.icaoCode}`,
      );
    case 'aircraftTypes':
      return merge(
        aircraftTypes.items,
        file.items,
        (t) => t.icaoCode,
        (t) => `aircraft type ${t.icaoCode}`,
      );
    case 'networks':
      return merge(
        networks.items,
        file.items.map(({ airlineIcao, name, aircraftTypeIcaos }) => {
          const context = `Network ${airlineIcao} / ${name}`;
          return {
            airlineId: airlineId(airlineIcao, context),
            name,
            aircraftTypeIds: aircraftTypeIcaos.map((code) => typeId(code, context)),
          };
        }),
        networkKey,
        (n) => `network ${n.name}`,
      );
    case 'airframes':
      return merge(
        airframes.items,
        file.items.map(({ airlineIcao, aircraftTypeIcao, ...frame }) => {
          const context = `Airframe ${frame.registration}`;
          return {
            ...frame,
            airlineId: airlineId(airlineIcao, context),
            aircraftTypeId: typeId(aircraftTypeIcao, context),
          };
        }),
        (a) => a.registration.toUpperCase(),
        (a) => `airframe ${a.registration}`,
      );
    case 'routes': {
      const byName = new Map(networks.items.map((n) => [networkKey(n), n]));
      return merge(
        routes.items,
        file.items.map(({ airlineIcao, networkName, aircraftTypeIcaos, ...route }) => {
          const context = `Flight ${airlineIcao} ${route.flightNumber}`;
          const network = byName.get(
            networkKey({ airlineId: airlineId(airlineIcao, context), name: networkName }),
          );
          if (!network) throw new CatalogConflict(`${context}: unknown network ${networkName}`);
          const aircraftTypeIds = aircraftTypeIcaos?.map((code) => {
            const id = typeId(code, context);
            if (!network.aircraftTypeIds.includes(id))
              throw new CatalogConflict(
                `${context}: ${code} is not allowed on network ${networkName}`,
              );
            return id;
          });
          return { ...route, networkId: network.id, ...(aircraftTypeIds && { aircraftTypeIds }) };
        }),
        sectorKey,
        (r) => `flight ${r.flightNumber} (${r.departureIcao} - ${r.arrivalIcao})`,
      );
    }
  }
}

export function exportAll(catalog: Catalog): CatalogFile {
  validateCatalog(catalog);
  return catalogFileSchema.parse({
    schemaVersion: 1,
    entity: 'catalog',
    airlines: exportCatalog(catalog, 'airlines'),
    aircraftTypes: exportCatalog(catalog, 'aircraftTypes'),
    networks: exportCatalog(catalog, 'networks'),
    airframes: exportCatalog(catalog, 'airframes'),
    routes: exportCatalog(catalog, 'routes'),
  });
}

export function mergeCatalog(target: Catalog, file: CatalogFile): void {
  // A complete transfer must resolve independently of any local references.
  const isolated = structuredClone(target);
  for (const key of catalogKeys) isolated[key].items = [];
  for (const key of catalogKeys) {
    importPortable(isolated, file[key]);
    if (isolated[key].items.length !== file[key].items.length)
      throw new CatalogConflict(`Duplicate entry in ${key}`);
  }
  validateCatalog(isolated);
  for (const key of catalogKeys) importPortable(target, file[key]);
}
