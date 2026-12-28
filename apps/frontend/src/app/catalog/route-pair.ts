import type { Lists, Values } from './catalog';

export function suggestPairId(values: Values, lists: Lists): string {
  const { networkId, departureIcao, arrivalIcao } = values;
  const network = lists.networks.find((item) => item.id === networkId);
  const airline = lists.airlines.find((item) => item.id === network?.airlineId);

  if (
    !airline ||
    typeof departureIcao !== 'string' ||
    typeof arrivalIcao !== 'string' ||
    departureIcao.length !== 4 ||
    arrivalIcao.length !== 4
  )
    return '';

  const bases = airline.baseIcaos;
  const reverse =
    Array.isArray(bases) && bases.includes(arrivalIcao) && !bases.includes(departureIcao);
  const [first, second] = reverse ? [arrivalIcao, departureIcao] : [departureIcao, arrivalIcao];
  const base = `${airline.icaoCode}-${first}-${second}`;
  const used = new Set(lists.routes.map((route) => route.routePairId));
  let candidate = base;

  for (let n = 2; used.has(candidate); n++) candidate = `${base}-${n}`;

  return candidate;
}

export function suggestReturnNumber(value: string): string {
  if (!/\d$/.test(value.trim())) return '';

  return value
    .trim()
    .replace(/\d+$/, (digits) => (BigInt(digits) + 1n).toString().padStart(digits.length, '0'));
}
