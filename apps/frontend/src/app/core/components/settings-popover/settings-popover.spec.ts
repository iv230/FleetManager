import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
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

  function saveButton(): HTMLButtonElement {
    const button = document.querySelector<HTMLButtonElement>(
      '[role="dialog"] button[type="submit"]',
    );
    if (!button) throw new Error('Missing Save button');
    return button;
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

  it('loads the chosen theme and sends only persisted preferences', async () => {
    const loading = service.load();
    http.expectOne(settingsPath).flush(settings);
    await loading;
    expect(document.documentElement.style.colorScheme).toBe('dark');
    await open();
    const button = saveButton();
    expect(button.disabled).toBe(false);
    button.click();
    TestBed.tick();
    expect(button.disabled).toBe(true);
    const save = http.expectOne({ method: 'PUT', url: settingsPath });
    expect(save.request.body).toEqual({ theme: 'dark', language: 'auto' });
    document.body.click();
    TestBed.tick();
    expect(button.isConnected).toBe(true);
    save.flush(settings);
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(gear);
  });

  it('keeps the previous settings and allows another attempt after a failed save', async () => {
    await open();
    const button = saveButton();
    button.click();
    http.expectOne(settingsPath).flush('secret', { status: 500, statusText: 'Error' });
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    expect(button.disabled).toBe(false);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not save');
    expect(service.settings()).toEqual({ theme: 'system', language: 'auto' });
  });

  it('offers a retry instead of overwriting unreadable settings', async () => {
    const load = service.load();
    http.expectOne(settingsPath).flush({ theme: 'unknown' });
    await load;
    await open();
    expect(document.querySelector('[role="dialog"] button[type="submit"]')).toBeNull();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not load');
    document.querySelector<HTMLButtonElement>('[role="dialog"] button:last-child')?.click();
    http.expectOne({ method: 'GET', url: settingsPath }).flush(settings);
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    expect(document.querySelector('[role="dialog"] button[type="submit"]')).not.toBeNull();
  });
});
