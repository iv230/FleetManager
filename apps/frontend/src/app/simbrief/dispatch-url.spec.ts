import { describe, expect, it } from 'vitest';
import { dispatchUrl } from './dispatch-url';

const airline = { id: 'afr', name: 'Air France', icaoCode: 'AFR', baseIcaos: [] };
const route = {
  id: 'out',
  networkId: 'network',
  departureIcao: 'LFMN',
  arrivalIcao: 'LFPG',
  flightNumber: 'AFR002A',
};
const type = { id: '320', icaoCode: 'A320', name: 'Airbus A320' };
const airframe = { id: 'a', airlineId: 'afr', aircraftTypeId: type.id, registration: 'F-TEST' };

describe('SimBrief dispatch', () => {
  it('opens the custom options page and separates the airline from the flight number', () => {
    const url = new URL(dispatchUrl(airline, route));

    expect(url.origin + url.pathname).toBe('https://dispatch.simbrief.com/options/custom');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      airline: 'AFR',
      fltnum: '002A',
      orig: 'LFMN',
      dest: 'LFPG',
    });
  });

  it('sends the type code or the complete saved airframe ID and encodes user values', () => {
    const standard = new URL(dispatchUrl(airline, route, { type, airframe }));
    expect(standard.searchParams.get('type')).toBe('A320');
    expect(standard.searchParams.get('reg')).toBe('F-TEST');

    const saved = new URL(
      dispatchUrl(
        airline,
        { ...route, flightNumber: '003' },
        {
          type,
          airframe: {
            ...airframe,
            registration: 'F+ABC&dest=TEST',
            simBriefAirframeId: '123456_1582090020',
          },
        },
      ),
    );
    expect(saved.searchParams.get('type')).toBe('123456_1582090020');
    expect(saved.searchParams.get('reg')).toBe('F+ABC&dest=TEST');
    expect(saved.searchParams.getAll('dest')).toEqual(['LFPG']);
    expect(saved.searchParams.get('fltnum')).toBe('003');
  });
});
