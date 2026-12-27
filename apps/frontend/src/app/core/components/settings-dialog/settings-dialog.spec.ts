import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { settingsPath } from '@fleet-manager/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SettingsService } from '../../services/settings.service';
import { SettingsDialog } from './settings-dialog';

describe('SettingsDialog', () => {
  let http: HttpTestingController;
  let service: SettingsService;
  let dialog: MatDialogRef<SettingsDialog>;
  const settings = { language: 'auto', theme: 'dark', resolvedLanguage: 'en' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SettingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    dialog?.close();
    document.documentElement.style.colorScheme = '';
    http.verify();
  });

  function open(): HTMLButtonElement {
    dialog = TestBed.inject(MatDialog).open(SettingsDialog, {
      enterAnimationDuration: 0,
      exitAnimationDuration: 0,
    });
    TestBed.tick();
    const button = document.querySelector<HTMLButtonElement>(
      '[role="dialog"] button[type="submit"]',
    );
    if (!button) throw new Error('Missing Save button');
    return button;
  }

  it('loads the chosen theme and sends only persisted preferences', async () => {
    const loading = service.load();
    http.expectOne(settingsPath).flush(settings);
    await loading;
    expect(document.documentElement.style.colorScheme).toBe('dark');
    const button = open();
    expect(button.disabled).toBe(false);
    button.click();
    TestBed.tick();
    expect(button.disabled).toBe(true);
    const save = http.expectOne({ method: 'PUT', url: settingsPath });
    expect(save.request.body).toEqual({ theme: 'dark', language: 'auto' });
    save.flush(settings);
    await Promise.resolve();
  });

  it('keeps the previous settings and allows another attempt after a failed save', async () => {
    const button = open();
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
    dialog = TestBed.inject(MatDialog).open(SettingsDialog);
    TestBed.tick();
    expect(document.querySelector('[role="dialog"] button[type="submit"]')).toBeNull();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not load');
    document.querySelector<HTMLButtonElement>('mat-dialog-actions button:last-child')?.click();
    http.expectOne({ method: 'GET', url: settingsPath }).flush(settings);
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    expect(document.querySelector('[role="dialog"] button[type="submit"]')).not.toBeNull();
  });
});
