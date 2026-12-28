import type { Airline, Network, Route } from '@fleet-manager/contracts';

import airportNames from './data/airport-names.json';

const airports: Record<string, string[]> = airportNames;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export interface RouteOption {
  departureName: string;
  arrivalName: string;
  searchText: string;
  label: string;
  airline: Airline;
  network: Network;
  route: Route;
  bases: string[];
}

export function routeOptions(
  airlines: Airline[],
  networks: Network[],
  routes: Route[],
): RouteOption[] {
  const companies = new Map(airlines.map((airline) => [airline.id, airline]));
  const groups = new Map(networks.map((network) => [network.id, network]));

  return routes.flatMap((route) => {
    const network = groups.get(route.networkId);
    const airline = network && companies.get(network.airlineId);

    if (!network || !airline) return [];

    const bases = [route.departureIcao, route.arrivalIcao].filter((code) =>
      airline.baseIcaos.includes(code),
    );

    const departure = airports[route.departureIcao] ?? [];
    const arrival = airports[route.arrivalIcao] ?? [];
    const departureName = departure[0] ?? '';
    const arrivalName = arrival[0] ?? '';
    const from = [route.departureIcao, departureName].filter(Boolean).join(' ');
    const to = [route.arrivalIcao, arrivalName].filter(Boolean).join(' ');
    const label = `${route.flightNumber} · ${from} → ${to}`;
    const searchText = normalize([label, departure[1], arrival[1]].join(' '));

    return [{ airline, network, route, bases, departureName, arrivalName, label, searchText }];
  });
}

export function searchRoutes(options: RouteOption[], query: string): RouteOption[] {
  const terms = normalize(query).split(/\s+/);

  return options.filter((item) => terms.every((term) => item.searchText.includes(term)));
}
