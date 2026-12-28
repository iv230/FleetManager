import type { Airline, Network, Route } from '@fleet-manager/contracts';

export interface RouteOption {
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

    return [{ airline, network, route, bases }];
  });
}
