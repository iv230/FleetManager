import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Dispatch } from './dispatch';

describe('Route selection', () => {
  let fixture: ComponentFixture<Dispatch>;
  let http: HttpTestingController;
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.removeItem('fleet-manager.dispatch');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Dispatch);
    root = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('fleet-manager.dispatch');
    http.verify();
  });

  async function load(fleetError = false, bases = ['LFMN', 'FMEE']) {
    http.expectOne('/api/aircraft-types').flush([
      { id: '320', icaoCode: 'A320', name: 'Airbus A320' },
      { id: '359', icaoCode: 'A359', name: 'Airbus A350-900' },
      { id: '388', icaoCode: 'A388', name: 'Airbus A380' },
    ]);
    const frames = http.expectOne('/api/airframes');

    if (fleetError) {
      frames.flush(null, { status: 500, statusText: 'Server error' });
    } else {
      frames.flush([
        { id: 'a', airlineId: 'afr', aircraftTypeId: '320', registration: 'F-TEST' },
        {
          id: 'b',
          airlineId: 'afr',
          aircraftTypeId: '359',
          registration: 'F-LONG',
          simBriefAirframeId: '123_456',
        },
        { id: 'c', airlineId: 'bcs', aircraftTypeId: '359', registration: 'D-TEST' },
        { id: 'd', airlineId: 'afr', aircraftTypeId: '388', registration: 'F-OUT' },
      ]);
    }

    http.expectOne('/api/airlines').flush([
      { id: 'afr', icaoCode: 'AFR', name: 'Air France', baseIcaos: bases },
      { id: 'bcs', icaoCode: 'BCS', name: 'Cargo', baseIcaos: [] },
    ]);
    http.expectOne('/api/networks').flush([
      { id: 'short', airlineId: 'afr', name: 'Regional', aircraftTypeIds: ['320', '359'] },
      { id: 'cargo', airlineId: 'bcs', name: 'Freight', aircraftTypeIds: [] },
    ]);
    http.expectOne('/api/routes').flush([
      {
        id: 'in',
        networkId: 'short',
        flightNumber: '012',
        departureIcao: 'LFPG',
        arrivalIcao: 'LFMN',
      },
      {
        id: 'out',
        networkId: 'short',
        flightNumber: '013',
        routePairId: 'reunion',
        departureIcao: 'FMEE',
        arrivalIcao: 'YSSY',
      },
      {
        id: 'unlinked',
        networkId: 'short',
        flightNumber: '014',
        departureIcao: 'YSSY',
        arrivalIcao: 'FMEE',
      },
      {
        id: 'return',
        networkId: 'short',
        flightNumber: '009X',
        aircraftTypeIds: ['320'],
        routePairId: 'reunion',
        departureIcao: 'YSSY',
        arrivalIcao: 'FMEE',
      },
      {
        id: 'other',
        routePairId: 'orphan',
        networkId: 'cargo',
        flightNumber: 'BCS42',
        departureIcao: 'ZZZZ',
        arrivalIcao: 'EGLL',
      },
    ]);
    await fixture.whenStable();
  }

  async function click(selector: string) {
    const element = root.querySelector<HTMLElement>(selector);

    if (!element) throw new Error(selector);

    element.click();
    await fixture.whenStable();
  }

  async function choose(field: string, label: string) {
    await click(`[formControlName="${field}"]`);
    const option = Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find((item) =>
      item.textContent?.includes(label),
    );

    if (!option) throw new Error(label);

    option.click();
    await fixture.whenStable();
  }

  async function reopen(fleetError = false) {
    fixture.destroy();
    fixture = TestBed.createComponent(Dispatch);
    root = fixture.nativeElement;
    fixture.detectChanges();
    await load(fleetError);
  }

  it('restores a flight, base, aircraft and panel state and forgets them on reset', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('base', 'FMEE');
    await choose('route', '013');
    await choose('airframeId', 'F-LONG');
    const before = dispatch().href;

    await reopen();
    expect(dispatch().href).toBe(before);
    expect(root.querySelector('footer strong')?.textContent).toBe('FMEE');
    expect(root.querySelector('mat-expansion-panel-header')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
    expect(root.querySelector('[formControlName=airframeId]')?.textContent).toContain('F-LONG');
    await click('mat-expansion-panel-header');
    await reopen();
    expect(root.querySelector('mat-expansion-panel-header')?.getAttribute('aria-expanded')).toBe(
      'true',
    );
    await click('.actions button:first-child');
    await reopen();
    expect(root.querySelector('article')).toBeNull();
    expect(root.querySelector<HTMLInputElement>('input')?.disabled).toBe(false);
    expect(localStorage.getItem('fleet-manager.dispatch')).toBeNull();
  });

  it('keeps partial filters and free text distinct from a selected route', async () => {
    await load();
    await choose('airline', 'AFR');
    await reopen();
    await choose('network', 'Regional');
    const input = root.querySelector<HTMLInputElement>('input[formControlName=route]');
    if (!input) throw new Error('Missing airport search');

    input.value = 'paris nice';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    await reopen();
    expect(root.querySelector<HTMLInputElement>('input[formControlName=route]')?.value).toBe(
      'paris nice',
    );
    expect(root.querySelector('article')).toBeNull();
    await click('.actions button:last-child');
    await reopen();
    expect(dispatch().searchParams.get('fltnum')).toBe('012');
  });

  it('retains the return flight but drops an unavailable aircraft', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('route', '013');
    await choose('airframeId', 'F-LONG');
    await reopen(true);
    expect(dispatch().searchParams.has('reg')).toBe(false);
    await reopen();
    expect(dispatch().searchParams.get('reg')).toBe('F-LONG');
    await click('article button');
    await reopen();
    expect(dispatch().searchParams.get('fltnum')).toBe('009X');
    expect(dispatch().searchParams.has('reg')).toBe(false);
  });

  it('revalidates aircraft restrictions and removed routes against the latest catalog', async () => {
    const saved = {
      airline: 'afr',
      network: 'short',
      base: 'FMEE',
      routeId: 'return',
      airframeId: 'b',
      query: '',
      expanded: false,
    };
    localStorage.setItem('fleet-manager.dispatch', JSON.stringify(saved));
    await load();
    expect(dispatch().searchParams.has('reg')).toBe(false);
    expect(dispatch().searchParams.get('fltnum')).toBe('009X');

    localStorage.setItem(
      'fleet-manager.dispatch',
      JSON.stringify({ ...saved, routeId: 'deleted' }),
    );
    await reopen();
    expect(root.querySelector('article')).toBeNull();
    expect(root.querySelector('mat-expansion-panel-header')?.getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(root.querySelector('[formControlName=base]')?.textContent).toContain('FMEE');
    expect(root.querySelector<HTMLInputElement>('input')?.disabled).toBe(false);
  });

  it('saves the last change when a reload starts before the next render', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    const input = root.querySelector<HTMLInputElement>('input[formControlName=route]');
    if (!input) throw new Error('Missing airport search');

    input.value = 'heathrow';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.dispatchEvent(new Event('pagehide'));
    await reopen();
    expect(root.querySelector<HTMLInputElement>('input[formControlName=route]')?.value).toBe(
      'heathrow',
    );
  });

  it('ignores malformed local state', async () => {
    localStorage.setItem('fleet-manager.dispatch', '{');
    await load();
    await choose('airline', 'BCS');
    await choose('network', 'Freight');
    await choose('route', 'EGLL');
    await reopen();
    expect(root.querySelector('article')?.textContent).toContain('BCS42');
  });

  it('filters by both airport names, city, ICAO and flight without selecting free text', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    const input = root.querySelector<HTMLInputElement>('input[formControlName=route]');

    if (!input) throw new Error('Missing airport search');

    input.focus();
    await fixture.whenStable();
    input.value = 'paris COTE lfpg 012';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    const panel = document.getElementById(input.getAttribute('aria-controls') ?? '');

    if (!panel) throw new Error('Missing airport suggestions');

    const options = panel.querySelectorAll<HTMLElement>('mat-option');
    expect(options).toHaveLength(1);
    expect(options.item(0).textContent).toContain('Charles de Gaulle');
    expect(options.item(0).textContent).toContain('Nice');
    expect(root.querySelector('article')).toBeNull();

    options.item(0).click();
    await fixture.whenStable();
    expect(root.querySelector('.sector small')?.textContent).toContain('Charles de Gaulle');
    expect(root.querySelector('.sector')?.textContent).toContain('Nice');
  });

  it('searches by IATA and displays local flags and an airline logo while retaining ICAO for dispatch', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    const input = root.querySelector<HTMLInputElement>('input[formControlName=route]');
    if (!input) throw new Error('Missing airport search');

    input.value = 'cdg NCE';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    await click('.actions button:last-child');

    expect(Array.from(root.querySelectorAll('.sector .iata'), (el) => el.textContent)).toEqual([
      'CDG',
      'NCE',
    ]);
    expect(root.querySelector('.company .logo')?.getAttribute('src')).toBe(
      'airlines/air-france/icon.svg',
    );
    expect(root.querySelector('.company .flag')?.getAttribute('alt')).toBe('France');
    expect(root.querySelectorAll('article img[src="flags/FR.svg"]')).toHaveLength(3);
    expect(dispatch().searchParams.get('orig')).toBe('LFPG');
    expect(dispatch().searchParams.get('dest')).toBe('LFMN');
  });

  it('respects an arrival base, collapses and resets all fields', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('base', 'LFMN');
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toContain('012');
    expect(dispatch().searchParams.get('fltnum')).toBe('012');
    expect(root.querySelector('mat-expansion-panel-header')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
    await click('mat-expansion-panel-header');
    await click('.actions button:first-child');
    expect(root.querySelector('article')).toBeNull();
    expect(root.querySelectorAll('mat-select[aria-disabled=true]')).toHaveLength(0);
    expect(root.querySelector<HTMLInputElement>('input')?.disabled).toBe(false);
  });

  it('allows manual selection without a base and a fresh selection after reset', async () => {
    await load();
    await choose('airline', 'BCS');
    await choose('network', 'Freight');
    await choose('route', 'EGLL');
    expect(root.querySelector('article')?.textContent).toContain('BCS42');
    expect(root.querySelector('.sector b')?.textContent).toBe('ZZZZ');
    expect(root.querySelector('.sector small')?.textContent?.trim()).toBe('');
    expect(root.querySelector('.airport:first-child .iata')).toBeNull();
    expect(root.querySelector('.airport:first-child .flag')).toBeNull();
    expect(root.querySelector('.company .flag')?.getAttribute('src')).toBe('flags/DE.svg');
    expect(root.querySelector('.company .logo')?.getAttribute('src')).toBe('airlines/BCS.png');
    await click('mat-expansion-panel-header');
    await click('.actions button:first-child');
    await choose('airline', 'AFR');
    expect(root.querySelector('article')).toBeNull();
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toContain('Air France');
  });

  it('switches both ways using the stored pair and keeps the selected base', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('base', 'FMEE');
    await choose('route', '013');

    const swap = 'article button[aria-label="Swap departure and arrival"]';
    expect(root.querySelector('.sector .iata')?.textContent).toBe('RUN');
    await click(swap);
    expect(Array.from(root.querySelectorAll('.sector .iata'), (el) => el.textContent)).toEqual([
      'SYD',
      'RUN',
    ]);
    expect(
      Array.from(root.querySelectorAll('.sector .flag'), (el) => el.getAttribute('src')),
    ).toEqual(['flags/AU.svg', 'flags/RE.svg']);
    expect(root.querySelector('header .flight')?.textContent).toContain('009X');
    expect(Array.from(root.querySelectorAll('.sector b'), (code) => code.textContent)).toEqual([
      'YSSY',
      'FMEE',
    ]);
    expect(root.querySelector('footer strong')?.textContent).toBe('FMEE');
    expect(root.querySelector<HTMLInputElement>('input[formControlName=route]')?.value).toContain(
      '009X',
    );

    await click(swap);
    expect(root.querySelector('header .flight')?.textContent).toContain('013');
    expect(root.querySelector('.sector b')?.textContent).toBe('FMEE');
  });

  it('hides swap for an unpaired reverse sector and a missing partner', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('route', '014');
    expect(root.querySelector('article button[aria-label]')).toBeNull();

    await click('mat-expansion-panel-header');
    await click('.actions button:first-child');
    await choose('airline', 'BCS');
    await choose('network', 'Freight');
    await choose('route', 'BCS42');
    expect(root.querySelector('article button[aria-label]')).toBeNull();
  });

  function dispatch(): URL {
    const link = root.querySelector<HTMLAnchorElement>('app-dispatch-panel a');

    if (!link) throw new Error('Missing SimBrief link');

    return new URL(link.href);
  }

  it('starts from an aircraft, remembers it and draws a compatible route', async () => {
    await load();
    await choose('airframeId', 'F-LONG');
    await reopen();
    expect(root.querySelector('[formControlName=airline]')?.textContent).toContain('AFR');
    expect(root.querySelector('[formControlName=typeId]')?.textContent).toContain('A359');
    await choose('base', 'FMEE');
    await click('.actions button:last-child');
    expect(['013', '014']).toContain(dispatch().searchParams.get('fltnum'));
    expect(dispatch().searchParams.get('reg')).toBe('F-LONG');
    expect(root.querySelector('app-dispatch-panel mat-select')).toBeNull();
    expect(root.querySelector('app-dispatch-panel')?.textContent).toContain('F-LONG');
  });

  it('draws an aircraft of the requested type and shows the same registration as SimBrief', async () => {
    await load();
    await choose('typeId', 'A320');
    await choose('base', 'LFMN');
    await click('.actions button:last-child');
    expect(dispatch().searchParams.get('reg')).toBe('F-TEST');
    const card = root.querySelector('app-dispatch-panel .aircraft');
    expect(card?.querySelector('strong')?.textContent).toBe('F-TEST');
    expect(card?.textContent).toContain('A320 · Airbus A320');
  });

  it('uses the selected base when both ends of a pair are bases', async () => {
    await load(false, ['FMEE', 'YSSY']);
    await choose('base', 'YSSY');
    await click('.actions button:last-child');
    expect(dispatch().searchParams.get('orig')).toBe('YSSY');
    expect(dispatch().searchParams.get('dest')).toBe('FMEE');
  });

  it('excludes a paired inbound flight from random draws but allows manual selection', async () => {
    await load();
    await choose('base', 'FMEE');
    const input = root.querySelector<HTMLInputElement>('input[formControlName=route]');
    if (!input) throw new Error('Missing airport search');
    input.value = '009X';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(root.querySelector<HTMLButtonElement>('.actions button:last-child')?.disabled).toBe(
      true,
    );
    await choose('route', '009X');
    expect(dispatch().searchParams.get('dest')).toBe('FMEE');
  });

  it('selects a type first and sends it without an invented registration', async () => {
    await load();
    await choose('typeId', 'A359');
    await reopen();
    await choose('route', '012');
    expect(dispatch().searchParams.get('type')).toBe('A359');
    expect(dispatch().searchParams.has('reg')).toBe(false);
    expect(dispatch().searchParams.get('fltnum')).toBe('012');
  });

  it('starts with the route and restricts both type and registration to that sector', async () => {
    await load();
    await choose('route', '009X');
    await click('mat-expansion-panel-header');
    expect(root.querySelector('[formControlName=network]')?.textContent).toContain('Regional');
    await click('[formControlName=typeId]');
    expect(document.querySelectorAll('mat-option')).toHaveLength(2);
    document.querySelectorAll<HTMLElement>('mat-option').item(1).click();
    await fixture.whenStable();
    await choose('airframeId', 'F-TEST');
    expect(dispatch().searchParams.get('reg')).toBe('F-TEST');
  });

  it('releases inferred constraints when clearing an aircraft and supports network-first selection', async () => {
    await load();
    await choose('airframeId', 'F-LONG');
    await choose('airframeId', 'All registrations');
    await choose('network', 'Freight');
    expect(root.querySelector('[formControlName=airline]')?.textContent).toContain('BCS');
    await click('.actions button:last-child');
    expect(dispatch().searchParams.get('airline')).toBe('BCS');
  });

  async function openDispatchPicker() {
    const selector = 'app-dispatch-panel mat-select';
    await click(selector);
    const id = root.querySelector(selector)?.getAttribute('aria-controls');
    const panel = id && document.getElementById(id);
    if (!panel) throw new Error('Missing aircraft options');

    return panel.querySelectorAll<HTMLElement>('mat-option');
  }

  it('reflects a lower selection in the form, card, saved state and SimBrief', async () => {
    await load();
    await choose('route', '013');
    const picker = 'app-dispatch-panel mat-select';
    expect(root.querySelector('app-dispatch-panel mat-label')?.textContent).toBe(
      'Choose in SimBrief',
    );
    const options = await openDispatchPicker();
    expect(options).toHaveLength(2);
    expect(options.item(1).textContent).toContain('F-LONG');
    options.item(1).click();
    await fixture.whenStable();

    expect(root.querySelector(picker)).toBeNull();
    expect(root.querySelector('app-dispatch-panel strong')?.textContent).toBe('F-LONG');
    expect(root.querySelector('[formControlName=airframeId]')?.textContent).toContain('F-LONG');
    expect(root.querySelector('[formControlName=typeId]')?.textContent).toContain('A359');
    expect(dispatch().searchParams.get('reg')).toBe('F-LONG');
    expect(dispatch().searchParams.get('type')).toBe('123_456');
    await reopen();
    expect(root.querySelector(picker)).toBeNull();
    expect(dispatch().searchParams.get('reg')).toBe('F-LONG');
    await click('mat-expansion-panel-header');
    await choose('airframeId', 'All registrations');
    expect(root.querySelector(picker)).not.toBeNull();
    expect(dispatch().searchParams.has('reg')).toBe(false);
  });

  it('limits the lower picker to the type selected above', async () => {
    await load();
    await choose('typeId', 'A320');
    await choose('route', '013');
    const options = await openDispatchPicker();
    expect(options).toHaveLength(1);
    expect(options.item(0).textContent).toContain('F-TEST');
    options.item(0).click();
    await fixture.whenStable();
    expect(dispatch().searchParams.get('reg')).toBe('F-TEST');
  });

  it('offers compatible aircraft only and drops an incompatible one on return', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('route', '013');
    expect(dispatch().searchParams.has('type')).toBe(false);
    await click('mat-select[formControlName=airframeId]');
    const select = root.querySelector('mat-select[formControlName=airframeId]');
    const panel = document.getElementById(select?.getAttribute('aria-controls') ?? '');
    const options = panel?.querySelectorAll<HTMLElement>('mat-option');
    expect(options).toHaveLength(3);
    expect(panel?.textContent).not.toContain('D-TEST');
    expect(panel?.textContent).not.toContain('F-OUT');
    options?.item(2).click();
    await fixture.whenStable();
    expect(dispatch().searchParams.get('type')).toBe('123_456');
    expect(dispatch().searchParams.get('reg')).toBe('F-LONG');
    await click('article button');
    expect(dispatch().searchParams.has('reg')).toBe(false);
    expect(dispatch().searchParams.get('orig')).toBe('YSSY');
    await choose('airframeId', 'F-TEST');
    expect(dispatch().searchParams.get('type')).toBe('A320');
    await click('article button');
    expect(dispatch().searchParams.get('reg')).toBe('F-TEST');
  });

  it('keeps dispatch available when fleet data cannot be loaded', async () => {
    await load(true);
    await click('.actions button:last-child');
    expect(dispatch().searchParams.has('reg')).toBe(false);
    expect(root.querySelector('app-dispatch-panel')?.textContent).toContain('Fleet unavailable');
  });

  it('fills all missing fields from a real sector', async () => {
    await load();
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toMatch(/012|013|014|BCS42/);
  });

  it('offers a retry on failure and links to Edit for an empty catalog', async () => {
    http.expectOne('/api/airlines').flush([]);
    http.expectOne('/api/networks').flush([]);
    http.expectOne('/api/airframes').flush([]);
    http.expectOne('/api/aircraft-types').flush([]);
    http.expectOne('/api/routes').flush(null, { status: 500, statusText: 'Server error' });
    await fixture.whenStable();
    expect(root.querySelector('[role=alert]')).toBeTruthy();
    await click('button');
    for (const resource of ['airlines', 'networks', 'routes', 'airframes', 'aircraft-types']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/edit');
  });
});
