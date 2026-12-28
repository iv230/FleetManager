import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Resolve legacy references on read. JsonStore backs up the original on the next write.
export async function migrateCodes(
  directory: string,
  entity: 'airlines' | 'routes',
  value: unknown,
): Promise<unknown> {
  if (
    !record(value) ||
    value.schemaVersion !== 1 ||
    value.entity !== entity ||
    !Array.isArray(value.items)
  )
    return value;

  const codes = new Map<string, string>();
  const needsCodes = value.items.some(
    (item) => entity === 'routes' || item?.baseAirportIds?.length,
  );

  if (needsCodes) {
    const legacy: unknown = JSON.parse(await readFile(join(directory, 'airports.json'), 'utf8'));

    if (
      !record(legacy) ||
      legacy.entity !== 'airports' ||
      legacy.schemaVersion !== 1 ||
      !Array.isArray(legacy.items)
    ) {
      throw new Error('Invalid airport index');
    }

    for (const entry of legacy.items) {
      if (
        !record(entry) ||
        typeof entry.id !== 'string' ||
        typeof entry.icaoCode !== 'string' ||
        codes.has(entry.id)
      ) {
        throw new Error('Invalid airport reference');
      }
      codes.set(entry.id, entry.icaoCode);
    }
  }

  const resolve = (id: unknown) => {
    if (typeof id !== 'string' || !codes.has(id)) throw new Error('Unresolved airport reference');

    return codes.get(id);
  };

  const items = value.items.map((row: unknown) => {
    if (!record(row)) throw new Error('Invalid catalog item');

    if (entity === 'airlines') {
      const { baseAirportIds, ...rest } = row;
      if (!Array.isArray(baseAirportIds) || 'baseIcaos' in rest) throw new Error('Invalid bases');

      return { ...rest, baseIcaos: baseAirportIds.map(resolve) };
    }

    const { departureAirportId, arrivalAirportId, ...rest } = row;
    if ('departureIcao' in rest || 'arrivalIcao' in rest) throw new Error('Invalid sector');

    return {
      ...rest,
      departureIcao: resolve(departureAirportId),
      arrivalIcao: resolve(arrivalAirportId),
    };
  });

  return { ...value, schemaVersion: 2, items };
}
