import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { settingsPath, type SettingsResponse } from '@fleet-manager/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let http: HttpTestingController;
  let service: SettingsService;
  const settings: SettingsResponse = { language: 'auto', theme: 'dark', resolvedLanguage: 'en' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SettingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    document.documentElement.style.colorScheme = '';
    http.verify();
  });

  it('returns cold HTTP observables with the validated settings response', () => {
    const load = service.load();
    const save = service.save({ theme: 'dark', language: 'auto' });
    http.expectNone(settingsPath);

    const responses: SettingsResponse[] = [];
    load.subscribe((response) => responses.push(response));
    http.expectOne({ method: 'GET', url: settingsPath }).flush(settings);
    save.subscribe((response) => responses.push(response));
    http.expectOne({ method: 'PUT', url: settingsPath }).flush(settings);
    expect(responses).toEqual([settings, settings]);
  });

  it('completes startup without emitting an invalid response or writing defaults', () => {
    let completed = false;
    service.load().subscribe({
      next: () => {
        throw new Error('Invalid settings emitted');
      },
      complete: () => {
        completed = true;
      },
    });
    http.expectOne({ method: 'GET', url: settingsPath }).flush({ theme: 'invalid' });
    expect(completed).toBe(true);
    expect(service.hasLoadError()).toBe(true);
    http.expectNone(settingsPath);
  });
});
