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

function airport(icao: string) {
  const [name = '', city = '', iata = '', country = ''] = airports[icao] ?? [];
  return { icao, name, city, iata, country };
}

export interface RouteOption {
  departure: ReturnType<typeof airport>;
  arrival: ReturnType<typeof airport>;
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

    const departure = airport(route.departureIcao);
    const arrival = airport(route.arrivalIcao);
    const from = [departure.icao, departure.name].filter(Boolean).join(' ');
    const to = [arrival.icao, arrival.name].filter(Boolean).join(' ');
    const label = `${route.flightNumber} · ${from} → ${to}`;
    const searchText = normalize(
      [label, departure.city, arrival.city, departure.iata, arrival.iata].join(' '),
    );

    return [{ airline, network, route, bases, departure, arrival, label, searchText }];
  });
}

export function searchRoutes(options: RouteOption[], query: string): RouteOption[] {
  const terms = normalize(query).split(/\s+/);

  return options.filter((item) => terms.every((term) => item.searchText.includes(term)));
}
