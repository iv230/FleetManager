import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from './app';
import { routes } from './app.routes';

describe('Application navigation', () => {
  let fixture: ComponentFixture<App>;
  let router: Router;
  let root: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(App);
    root = fixture.nativeElement;
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('starts on Dispatch and navigates to Edit through the second tab without loading the demo', async () => {
    await router.navigateByUrl('/');
    TestBed.tick();
    for (const resource of ['airlines', 'networks', 'routes', 'airframes', 'aircraft-types']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    const tabs = root.querySelectorAll<HTMLAnchorElement>('nav a');
    expect(Array.from(tabs, (link) => link.textContent?.trim())).toEqual([
      'Dispatch',
      'Edit',
      'Hello World',
    ]);
    expect(router.url).toBe('/dispatch');
    expect(root.querySelector('main h1')?.textContent).toBe('Dispatch');
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

    tabs[1]?.click();
    await fixture.whenStable();
    expect(router.url).toBe('/edit');
    for (const resource of ['airlines', 'aircraft-types', 'networks', 'airframes', 'routes']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    expect(root.querySelectorAll('mat-expansion-panel')).toHaveLength(5);
    expect(root.querySelector('main h1')?.textContent).toBe('Edit');
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
  });

  it('redirects existing View links to Dispatch', async () => {
    await router.navigateByUrl('/view');
    TestBed.tick();
    for (const resource of ['airlines', 'networks', 'routes', 'airframes', 'aircraft-types']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    expect(router.url).toBe('/dispatch');
    expect(root.querySelector('nav a')?.getAttribute('aria-selected')).toBe('true');
  });

  it('opens the demo directly and returns to Dispatch for an unknown route', async () => {
    await router.navigateByUrl('/hello-world');
    TestBed.tick();
    http.expectOne('/api/hello').flush({ message: 'Test greeting' });
    http.expectOne('/api/hello/icao').flush({ icaoCode: null });
    await fixture.whenStable();
    expect(root.querySelector('main h1')?.textContent).toBe('Test greeting');

    await router.navigateByUrl('/unknown');
    TestBed.tick();
    for (const resource of ['airlines', 'networks', 'routes', 'airframes', 'aircraft-types']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    expect(router.url).toBe('/dispatch');
    expect(root.querySelector('main h1')?.textContent).toBe('Dispatch');
  });
});
