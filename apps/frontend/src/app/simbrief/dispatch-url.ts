import type { AircraftType, Airline, Route } from '@fleet-manager/contracts';
import type { Aircraft } from '../routes/compatible-aircraft';

export function dispatchUrl(
  airline: Airline,
  route: Route,
  aircraft?: Aircraft,
  selectedType?: AircraftType,
): string {
  const url = new URL('https://dispatch.simbrief.com/options/custom');
  const code = airline.icaoCode;
  const number = route.flightNumber.trim();
  const suffix = number.slice(code.length).trim();

  // Some catalogs include the airline prefix in the flight number.
  const prefixed = number.toUpperCase().startsWith(code) && suffix.length > 0;
  url.searchParams.set('airline', code);
  url.searchParams.set('fltnum', prefixed ? suffix : number);
  url.searchParams.set('orig', route.departureIcao);
  url.searchParams.set('dest', route.arrivalIcao);

  if (aircraft) {
    const { airframe, type } = aircraft;

    url.searchParams.set('type', airframe.simBriefAirframeId?.trim() || type.icaoCode);
    url.searchParams.set('reg', airframe.registration);
  } else if (selectedType) {
    url.searchParams.set('type', selectedType.icaoCode);
  }

  return url.href;
}
