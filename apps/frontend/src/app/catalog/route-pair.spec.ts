import { describe, expect, it } from 'vitest';
import type { Lists } from './catalog';
import { suggestPairId, suggestReturnNumber } from './route-pair';

describe('Return flight suggestions', () => {
  const lists: Lists = {
    airlines: [{ id: 'airline', icaoCode: 'AFR', baseIcaos: ['LFMN'] }],
    networks: [{ id: 'network', airlineId: 'airline' }],
    aircraftTypes: [],
    airframes: [],
    routes: [],
  };
  const sector = { networkId: 'network', departureIcao: 'LFPG', arrivalIcao: 'LFMN' };

  it('puts the only base first and avoids existing pairs', () => {
    expect(suggestPairId(sector, lists)).toBe('AFR-LFMN-LFPG');
    expect(
      suggestPairId(sector, { ...lists, routes: [{ id: 'r', routePairId: 'AFR-LFMN-LFPG' }] }),
    ).toBe('AFR-LFMN-LFPG-2');
  });

  it('uses the departure first without a unique base and waits for complete codes', () => {
    expect(suggestPairId({ ...sector, arrivalIcao: 'EGLL' }, lists)).toBe('AFR-LFPG-EGLL');
    expect(suggestPairId({ ...sector, arrivalIcao: 'EG' }, lists)).toBe('');
  });

  it('increments the numeric suffix and keeps the prefix and padding', () => {
    expect(suggestReturnNumber('AFR0099')).toBe('AFR0100');
    expect(suggestReturnNumber('9999')).toBe('10000');
    expect(suggestReturnNumber('VIP')).toBe('');
  });
});
