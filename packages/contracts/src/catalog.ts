import {
  array,
  literal,
  minLength,
  optional,
  refine,
  regex,
  strictObject,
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

export const airlineSchema = strictObject({
  id,
  icaoCode: string().check(regex(/^[A-Z]{3}$/)),
  name: text,
  baseIcaos: array(airportIcao).check(refine((codes) => new Set(codes).size === codes.length)),
});
export type Airline = Infer<typeof airlineSchema>;

export const aircraftTypeSchema = strictObject({
  id,
  icaoCode: string().check(regex(/^[A-Z0-9]{2,4}$/)),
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

function resource<K extends string, S extends ZodMiniType, V extends 1 | 2>(
  entity: K,
  path: string,
  item: S,
  schemaVersion: V,
) {
  const document = strictObject({
    schemaVersion: literal(schemaVersion),
    entity: literal(entity),
    items: array(item),
  });
  return { entity, path, item, document, schemaVersion };
}

export const catalogResources = {
  airlines: resource('airlines', '/api/airlines', airlineSchema, 2),
  aircraftTypes: resource('aircraftTypes', '/api/aircraft-types', aircraftTypeSchema, 1),
  networks: resource('networks', '/api/networks', networkSchema, 1),
  airframes: resource('airframes', '/api/airframes', airframeSchema, 1),
  routes: resource('routes', '/api/routes', routeSchema, 2),
};

export type Catalog = {
  [K in keyof typeof catalogResources]: Infer<(typeof catalogResources)[K]['document']>;
};
