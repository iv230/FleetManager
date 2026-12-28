import type { AircraftType, Airframe, Network, Route } from '@fleet-manager/contracts';

export interface Fleet {
  airframes: Airframe[];
  types: AircraftType[];
}

export interface Aircraft {
  airframe: Airframe;
  type: AircraftType;
}

export function compatibleAircraft(fleet: Fleet, network: Network, route: Route): Aircraft[] {
  const allowed = new Set(route.aircraftTypeIds ?? network.aircraftTypeIds);
  const types = new Map(fleet.types.map((type) => [type.id, type]));

  return fleet.airframes.flatMap((airframe) => {
    if (airframe.airlineId !== network.airlineId || !allowed.has(airframe.aircraftTypeId))
      return [];

    const type = types.get(airframe.aircraftTypeId);

    return type ? [{ airframe, type }] : [];
  });
}
