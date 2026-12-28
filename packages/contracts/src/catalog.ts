import {
  array,
  literal,
  minLength,
  optional,
  refine,
  regex,
  strictObject,
  discriminatedUnion,
  omit,
  string,
  type infer as Infer,
  type ZodMiniType,
} from 'zod/mini';

const text = string().check(
  minLength(1),
  refine((value) => value === value.trim()),
);
export const catalogIdSchema = string().check(
  regex(/^[A-Za-z0-9_-]{1,128}$/),
  refine((value) => !/^(import|export)$/i.test(value)),
);
const id = catalogIdSchema;
const references = array(id).check(refine((ids) => new Set(ids).size === ids.length));

const airportIcao = string().check(regex(/^[A-Z]{4}$/));

const airlineIcao = string().check(regex(/^[A-Z]{3}$/));
const aircraftTypeIcao = string().check(regex(/^[A-Z0-9]{2,4}$/));
const aircraftTypeIcaos = array(aircraftTypeIcao).check(
  refine((codes) => new Set(codes).size === codes.length),
);

export const airlineSchema = strictObject({
  id,
  icaoCode: airlineIcao,
  name: text,
  baseIcaos: array(airportIcao).check(refine((codes) => new Set(codes).size === codes.length)),
});
export type Airline = Infer<typeof airlineSchema>;

export const aircraftTypeSchema = strictObject({
  id,
  icaoCode: aircraftTypeIcao,
  name: text,
});
export type AircraftType = Infer<typeof aircraftTypeSchema>;

export const networkSchema = strictObject({
  id,
  airlineId: id,
  name: text,
  aircraftTypeIds: references,
});
export type Network = Infer<typeof networkSchema>;

export const airframeSchema = strictObject({
  id,
  airlineId: id,
  aircraftTypeId: id,
  registration: text,
  simBriefAirframeId: optional(text),
});
export type Airframe = Infer<typeof airframeSchema>;

const sectorFields = {
  networkId: id,
  departureIcao: airportIcao,
  arrivalIcao: airportIcao,
  flightNumber: text,
  aircraftTypeIds: optional(references.check(minLength(1))),
};

export const routeSchema = strictObject({
  id,
  ...sectorFields,
  routePairId: optional(id),
});
export type Route = Infer<typeof routeSchema>;

export const routePairSchema = strictObject({
  ...sectorFields,
  routePairId: id,
  returnFlightNumber: text,
});
export type RoutePairInput = Infer<typeof routePairSchema>;
export const routePairPath = '/api/routes/pair';

export type CatalogInput<T extends { id: string }> = Omit<T, 'id'>;

function resource<K extends string, S extends ZodMiniType, V extends 1 | 2, E extends ZodMiniType>(
  entity: K,
  path: string,
  item: S,
  schemaVersion: V,
  exchangeItem: E,
) {
  const document = strictObject({
    schemaVersion: literal(schemaVersion),
    entity: literal(entity),
    items: array(item),
  });
  const portable = strictObject({
    schemaVersion: literal(3),
    entity: literal(entity),
    items: array(exchangeItem),
  });
  const file = discriminatedUnion('schemaVersion', [document, portable]);

  return { entity, path, item, document, schemaVersion, portable, file };
}

export const catalogResources = {
  airlines: resource(
    'airlines',
    '/api/airlines',
    airlineSchema,
    2,
    omit(airlineSchema, { id: true }),
  ),
  aircraftTypes: resource(
    'aircraftTypes',
    '/api/aircraft-types',
    aircraftTypeSchema,
    1,
    omit(aircraftTypeSchema, { id: true }),
  ),
  networks: resource(
    'networks',
    '/api/networks',
    networkSchema,
    1,
    strictObject({ airlineIcao, name: text, aircraftTypeIcaos }),
  ),
  airframes: resource(
    'airframes',
    '/api/airframes',
    airframeSchema,
    1,
    strictObject({
      airlineIcao,
      aircraftTypeIcao,
      registration: text,
      simBriefAirframeId: optional(text),
    }),
  ),
  routes: resource(
    'routes',
    '/api/routes',
    routeSchema,
    2,
    strictObject({
      airlineIcao,
      networkName: text,
      departureIcao: airportIcao,
      arrivalIcao: airportIcao,
      flightNumber: text,
      aircraftTypeIcaos: optional(aircraftTypeIcaos.check(minLength(1))),
      routePairId: optional(id),
    }),
  ),
};

export type Catalog = {
  [K in keyof typeof catalogResources]: Infer<(typeof catalogResources)[K]['document']>;
};

export type CatalogFiles = {
  [K in keyof typeof catalogResources]: Infer<(typeof catalogResources)[K]['file']>;
};
export type PortableCatalog = {
  [K in keyof typeof catalogResources]: Infer<(typeof catalogResources)[K]['portable']>;
};
