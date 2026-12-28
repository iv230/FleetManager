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

export const airportSchema = strictObject({
  id,
  icaoCode: string().check(regex(/^[A-Z]{4}$/)),
  name: text,
  country: optional(text),
});
export type Airport = Infer<typeof airportSchema>;

export const airlineSchema = strictObject({
  id,
  icaoCode: string().check(regex(/^[A-Z]{3}$/)),
  name: text,
  baseAirportIds: references,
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

export const routeSchema = strictObject({
  id,
  networkId: id,
  departureAirportId: id,
  arrivalAirportId: id,
  flightNumber: text,
  aircraftTypeIds: optional(references.check(minLength(1))),
  routePairId: optional(id),
});
export type Route = Infer<typeof routeSchema>;

export type CatalogInput<T extends { id: string }> = Omit<T, 'id'>;

function resource<K extends string, S extends ZodMiniType>(entity: K, path: string, item: S) {
  const document = strictObject({
    schemaVersion: literal(1),
    entity: literal(entity),
    items: array(item),
  });
  return { entity, path, item, document };
}

export const catalogResources = {
  airports: resource('airports', '/api/airports', airportSchema),
  airlines: resource('airlines', '/api/airlines', airlineSchema),
  aircraftTypes: resource('aircraftTypes', '/api/aircraft-types', aircraftTypeSchema),
  networks: resource('networks', '/api/networks', networkSchema),
  airframes: resource('airframes', '/api/airframes', airframeSchema),
  routes: resource('routes', '/api/routes', routeSchema),
};

export type Catalog = {
  [K in keyof typeof catalogResources]: Infer<(typeof catalogResources)[K]['document']>;
};
