import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { provideRouter } from '@angular/router';
import { settingsPath } from '@fleet-manager/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../../app';
import { SettingsService } from '../../services/settings.service';

describe('SettingsPopover', () => {
  let http: HttpTestingController;
  let service: SettingsService;
  let fixture: ComponentFixture<App>;
  let gear: HTMLButtonElement;
  const settings = { language: 'auto', theme: 'dark', resolvedLanguage: 'en' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MatIconTestingModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    gear = fixture.nativeElement.querySelector('button[aria-haspopup="dialog"]');
    service = TestBed.inject(SettingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    document.documentElement.style.colorScheme = '';
    http.verify();
  });

  async function open(): Promise<void> {
    gear.click();
    await fixture.whenStable();
    expect(gear.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  }

  function select(index: number, label: string): void {
    const field = document.querySelectorAll<HTMLElement>('[role="combobox"]')[index];
    if (!field) throw new Error('Missing setting');
    field.click();
    TestBed.tick();
    const option = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (element) => element.textContent?.trim() === label,
    );
    if (!option) throw new Error('Missing option');
    option.click();
    TestBed.tick();
  }

  it('opens a non-modal panel and restores focus on Escape', async () => {
    await open();
    expect(document.querySelector('[aria-modal="true"]')).toBeNull();
    expect(document.activeElement?.textContent).toBe('Settings');
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
    );
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(gear.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(gear);
  });

  it('closes on a second click or an outside click without saving', async () => {
    await open();
    gear.click();
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await open();
    document.body.click();
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    http.expectNone(settingsPath);
  });

  it('applies the theme immediately and keeps the panel open after saving', async () => {
    service.load().subscribe();
    http.expectOne(settingsPath).flush(settings);
    await open();
    expect(document.querySelectorAll('[role="dialog"] form mat-select')).toHaveLength(2);
    expect(document.querySelector('[role="dialog"] button')).toBeNull();
    expect(document.documentElement.style.colorScheme).toBe('dark');

    select(0, 'Light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    const save = http.expectOne({ method: 'PUT', url: settingsPath });
    expect(save.request.body).toEqual({ theme: 'light', language: 'auto' });
    save.flush({ ...settings, theme: 'light' });
    TestBed.tick();
    expect(service.settings().theme).toBe('light');
    expect(gear.getAttribute('aria-expanded')).toBe('true');
    document.body.click();
    await fixture.whenStable();
    await open();
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain('Light');
  });

  it('serializes rapid changes without reverting the latest selection', async () => {
    await open();
    select(0, 'Dark');
    const first = http.expectOne(settingsPath);
    select(0, 'Light');
    select(1, 'English');
    http.expectNone(settingsPath);
    expect(document.documentElement.style.colorScheme).toBe('light');

    first.flush(settings);
    const last = http.expectOne({ method: 'PUT', url: settingsPath });
    expect(last.request.body).toEqual({ theme: 'light', language: 'en' });
    expect(document.documentElement.style.colorScheme).toBe('light');
    last.flush({ ...settings, theme: 'light', language: 'en' });
    TestBed.tick();
    expect(service.settings()).toEqual({ theme: 'light', language: 'en' });
    expect(service.isBusy()).toBe(false);
  });

  it('saves the latest selection even if a superseded request fails', async () => {
    await open();
    select(0, 'Dark');
    const first = http.expectOne(settingsPath);
    select(0, 'Light');
    first.flush(null, { status: 500, statusText: 'Error' });
    const last = http.expectOne(settingsPath);
    expect(last.request.body).toEqual({ theme: 'light', language: 'auto' });
    last.flush({ ...settings, theme: 'light' });
    TestBed.tick();
    expect(service.settings().theme).toBe('light');
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('keeps the first confirmed selection if the following write fails', async () => {
    await open();
    select(1, 'English');
    const first = http.expectOne(settingsPath);
    select(0, 'Dark');
    first.flush({ ...settings, language: 'en', theme: 'system' });
    http.expectOne(settingsPath).flush(null, { status: 500, statusText: 'Error' });
    TestBed.tick();
    expect(service.settings()).toEqual({ theme: 'system', language: 'en' });
    expect(document.documentElement.style.colorScheme).toBe('light dark');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not save');
  });

  it('restores the last saved theme and selections after a failed write', async () => {
    await open();
    select(0, 'Dark');
    http.expectOne(settingsPath).flush(settings);
    TestBed.tick();
    select(0, 'Light');
    http.expectOne(settingsPath).flush('secret', { status: 500, statusText: 'Error' });
    TestBed.tick();
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain('Dark');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not save');
    expect(service.settings()).toEqual({ theme: 'dark', language: 'auto' });

    select(1, 'English');
    const next = http.expectOne(settingsPath);
    expect(next.request.body).toEqual({ theme: 'dark', language: 'en' });
    next.flush({ ...settings, language: 'en' });
    TestBed.tick();
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('offers a retry instead of overwriting unreadable settings', async () => {
    service.load().subscribe();
    http.expectOne(settingsPath).flush({ theme: 'unknown' });
    await open();
    expect(document.querySelector('[role="combobox"]')).toBeNull();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not load');
    document.querySelector<HTMLButtonElement>('[role="dialog"] button')?.click();
    http.expectOne({ method: 'GET', url: settingsPath }).flush(settings);
    TestBed.tick();
    expect(document.querySelectorAll('[role="combobox"]')).toHaveLength(2);
    http.expectNone(settingsPath);
  });
});
