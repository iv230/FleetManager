import { strictObject, string, optional, array, type infer as Infer } from 'zod/mini';

export const airportSchema = strictObject({
  id: string(),
  icaoCode: string(),
  name: string(),
  country: optional(string()),
});
export type Airport = Infer<typeof airportSchema>;

export const airlineSchema = strictObject({
  id: string(),
  code: string(),
  name: string(),
  baseAirportIds: array(string()),
});
export type Airline = Infer<typeof airlineSchema>;

export const aircraftSchema = strictObject({
  id: string(),
  airlineId: string(),
  aircraftType: string(),
  registration: string(),
  simBriefAirframeId: optional(string()),
});
export type Aircraft = Infer<typeof aircraftSchema>;

export const routeSchema = strictObject({
  id: string(),
  airlineId: string(),
  departureAirportId: string(),
  arrivalAirportId: string(),
  flightNumber: string(),
  aircraftTypes: optional(array(string())),
  routePairId: optional(string()),
});
export type Route = Infer<typeof routeSchema>;
