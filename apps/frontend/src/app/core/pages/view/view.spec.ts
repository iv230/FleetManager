import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { View } from './view';

describe('Route selection', () => {
  let fixture: ComponentFixture<View>;
  let http: HttpTestingController;
  let root: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(View);
    root = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function load() {
    http.expectOne('/api/airlines').flush([
      { id: 'afr', icaoCode: 'AFR', name: 'Air France', baseIcaos: ['LFMN', 'FMEE'] },
      { id: 'bcs', icaoCode: 'BCS', name: 'Cargo', baseIcaos: [] },
    ]);
    http.expectOne('/api/networks').flush([
      { id: 'short', airlineId: 'afr', name: 'Regional', aircraftTypeIds: [] },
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

  it('respects an arrival base, collapses and resets all fields', async () => {
    await load();
    await choose('airline', 'AFR');
    await choose('network', 'Regional');
    await choose('base', 'LFMN');
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toContain('012');
    expect(root.querySelector('article button')?.hasAttribute('disabled')).toBe(true);
    expect(root.querySelector('mat-expansion-panel-header')?.getAttribute('aria-expanded')).toBe(
      'false',
    );
    await click('mat-expansion-panel-header');
    await click('.actions button:first-child');
    expect(root.querySelector('article')).toBeNull();
    expect(root.querySelectorAll('mat-select[aria-disabled=true]')).toHaveLength(2);
    expect(root.querySelector<HTMLInputElement>('input')?.disabled).toBe(true);
  });

  it('allows manual selection without a base and clears dependent fields on airline change', async () => {
    await load();
    await choose('airline', 'BCS');
    await choose('network', 'Freight');
    await choose('route', 'EGLL');
    expect(root.querySelector('article')?.textContent).toContain('BCS42');
    expect(root.querySelector('.sector b')?.textContent).toBe('ZZZZ');
    expect(root.querySelector('.sector small')?.textContent).toBe('');
    await click('mat-expansion-panel-header');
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
    await click(swap);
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
    await choose('airline', 'BCS');
    await choose('network', 'Freight');
    await choose('route', 'BCS42');
    expect(root.querySelector('article button[aria-label]')).toBeNull();
  });

  it('fills all missing fields from a real sector', async () => {
    await load();
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toMatch(/012|013|014|009X|BCS42/);
  });

  it('offers a retry on failure and links to Edit for an empty catalog', async () => {
    http.expectOne('/api/airlines').flush([]);
    http.expectOne('/api/networks').flush([]);
    http.expectOne('/api/routes').flush(null, { status: 500, statusText: 'Server error' });
    await fixture.whenStable();
    expect(root.querySelector('[role=alert]')).toBeTruthy();
    await click('button');
    for (const resource of ['airlines', 'networks', 'routes']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/edit');
  });
});
