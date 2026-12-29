import type { AircraftType, Airframe } from '@fleet-manager/contracts';
import type { RouteOption } from './route-options';

export interface Fleet {
  airframes: Airframe[];
  types: AircraftType[];
}

export interface Aircraft {
  airframe: Airframe;
  type: AircraftType;
}

export function aircraftList(fleet: Fleet | null): Aircraft[] {
  if (!fleet) return [];

  const types = new Map(fleet.types.map((type) => [type.id, type]));
  return fleet.airframes.flatMap((airframe) => {
    const type = types.get(airframe.aircraftTypeId);
    return type ? [{ airframe, type }] : [];
  });
}

export function allowedTypes(item: RouteOption): string[] {
  return item.route.aircraftTypeIds ?? item.network.aircraftTypeIds;
}

export function compatible(item: RouteOption, aircraft: Aircraft): boolean {
  return (
    item.airline.id === aircraft.airframe.airlineId && allowedTypes(item).includes(aircraft.type.id)
  );
}

export interface Filters {
  airline: string;
  network: string;
  base: string;
  typeId: string;
  airframeId: string;
  route: string | RouteOption;
}

// Each list ignores its own value so the user can still change that filter.
export function filterRoutes(
  options: RouteOption[],
  filters: Filters,
  aircraft: Aircraft | undefined,
  except: keyof Filters,
): RouteOption[] {
  const { airline, network, base, typeId, route } = filters;
  const routes = except !== 'route' && typeof route !== 'string' ? [route] : options;

  return routes.filter(
    (item) =>
      (except === 'airline' || !airline || item.airline.id === airline) &&
      (except === 'network' || !network || item.network.id === network) &&
      (except === 'base' || !base || item.bases.includes(base)) &&
      (except === 'typeId' || !typeId || allowedTypes(item).includes(typeId)) &&
      (except === 'airframeId' || !aircraft || compatible(item, aircraft)),
  );
}
