import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import config from '../../../desktop/tauri.conf.json';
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

  it('starts on Dispatch and navigates to Edit through the second tab', async () => {
    await router.navigateByUrl('/');
    TestBed.tick();
    for (const resource of ['airlines', 'networks', 'routes', 'airframes', 'aircraft-types']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    const tabs = root.querySelectorAll<HTMLAnchorElement>('nav a');
    expect(Array.from(tabs, (link) => link.textContent?.trim())).toEqual(['Dispatch', 'Edit']);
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

  it('opens About from the toolbar with the packaged version and local notices', async () => {
    root.querySelector<HTMLButtonElement>('button[aria-label="About Fleet Manager"]')?.click();
    await vi.waitFor(
      () => {
        expect(document.querySelector('app-about-dialog')?.textContent).toContain(
          `v${config.version}`,
        );
      },
      { timeout: 5000 },
    );
    const dialog = document.querySelector('app-about-dialog');
    if (!dialog) throw new Error('Missing About dialog');

    expect(dialog.querySelectorAll('mat-expansion-panel')).toHaveLength(4);
    expect(Array.from(dialog.querySelectorAll('a'), (link) => link.href)).toEqual([
      'https://github.com/iv230/FleetManager',
      'https://github.com/iv230/FleetManager/issues/new',
    ]);
    http.expectNone(() => true);
    dialog.querySelectorAll<HTMLElement>('mat-expansion-panel-header')[1]?.click();
    await fixture.whenStable();
    const button = dialog.querySelector<HTMLButtonElement>('mat-expansion-panel button');
    button?.click();
    http.expectOne('flags/LICENSE').flush('Local flag notice');
    await fixture.whenStable();
    expect(dialog.querySelector('pre')?.textContent).toBe('Local flag notice');
    button?.click();
    await fixture.whenStable();
    expect(dialog.querySelector('pre')).toBeNull();
    button?.click();
    http.expectOne('flags/LICENSE').flush('<!doctype html><html></html>');
    await fixture.whenStable();
    expect(dialog.querySelector('[role=alert]')?.textContent).toContain('Could not load');
    dialog.querySelector<HTMLButtonElement>('button[mat-dialog-close]')?.click();
    await fixture.whenStable();
    await vi.waitFor(() => expect(document.querySelector('app-about-dialog')).toBeNull());
  });

  it.each(['/view', '/hello-world', '/unknown'])('redirects %s to Dispatch', async (path) => {
    await router.navigateByUrl(path);
    TestBed.tick();
    for (const resource of ['airlines', 'networks', 'routes', 'airframes', 'aircraft-types']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
    expect(router.url).toBe('/dispatch');
    expect(root.querySelector('nav a')?.getAttribute('aria-selected')).toBe('true');
  });
});
