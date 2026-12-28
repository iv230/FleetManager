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
        departureIcao: 'FMEE',
        arrivalIcao: 'YSSY',
      },
      {
        id: 'other',
        networkId: 'cargo',
        flightNumber: 'BCS42',
        departureIcao: 'EDDP',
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
    await click(`mat-select[formControlName="${field}"]`);
    const option = Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find((item) =>
      item.textContent?.includes(label),
    );

    if (!option) throw new Error(label);

    option.click();
    await fixture.whenStable();
  }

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
    expect(root.querySelectorAll('mat-select[aria-disabled=true]')).toHaveLength(3);
  });

  it('allows manual selection without a base and clears dependent fields on airline change', async () => {
    await load();
    await choose('airline', 'BCS');
    await choose('network', 'Freight');
    await choose('route', 'EGLL');
    expect(root.querySelector('article')?.textContent).toContain('BCS42');
    await click('mat-expansion-panel-header');
    await choose('airline', 'AFR');
    expect(root.querySelector('article')).toBeNull();
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toContain('Air France');
  });

  it('fills all missing fields from a real sector', async () => {
    await load();
    await click('.actions button:last-child');
    expect(root.querySelector('article')?.textContent).toMatch(/012|013|BCS42/);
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
