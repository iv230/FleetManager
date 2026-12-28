import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable, LOCALE_ID, signal } from '@angular/core';
import {
  defaultSettings,
  settingsPath,
  settingsResponseSchema,
  type Settings,
  type SettingsResponse,
} from '@fleet-manager/contracts';
import { catchError, defer, EMPTY, finalize, map, type Observable, tap } from 'rxjs';
import { ThemeService } from './theme.service';

const reopenKey = 'fleet-manager.reopen-settings';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly locale = inject(LOCALE_ID);
  private readonly themeService = inject(ThemeService);

  private readonly current = signal<Settings>(defaultSettings);
  private readonly loadFailed = signal(false);
  private readonly saveFailed = signal(false);
  private readonly busy = signal(false);

  private confirmed?: SettingsResponse;

  readonly isBusy = this.busy.asReadonly();
  readonly settings = this.current.asReadonly();
  readonly hasSaveError = this.saveFailed.asReadonly();
  readonly hasLoadError = this.loadFailed.asReadonly();

  consumeReopenRequest(): boolean {
    try {
      const storage = this.document.defaultView?.sessionStorage;
      const request = storage?.getItem(reopenKey);

      storage?.removeItem(reopenKey);

      const language = this.locale.split('-')[0];
      this.saveFailed.set(request === `${language}-error`);

      return request === language || this.saveFailed();
    } catch {
      return false;
    }
  }

  load(): Observable<SettingsResponse> {
    return defer(() => {
      this.busy.set(true);
      return this.http.get<unknown>(settingsPath, { timeout: 5000 });
    }).pipe(
      map((value) => settingsResponseSchema.parse(value)),
      tap((response) => {
        this.loadFailed.set(false);
        this.apply(response, false);
      }),
      catchError(() => {
        this.loadFailed.set(true);
        this.themeService.apply(this.current().theme);
        return EMPTY;
      }),
      finalize(() => this.busy.set(false)),
    );
  }

  preview(theme: Settings['theme']): void {
    this.busy.set(true);
    this.saveFailed.set(false);
    this.themeService.apply(theme);
  }

  save(settings: Settings): Observable<SettingsResponse> {
    return this.http.put<unknown>(settingsPath, settings, { timeout: 5000 }).pipe(
      map((value) => settingsResponseSchema.parse(value)),
      tap((response) => {
        this.confirmed = response;
      }),
    );
  }

  finishSave(failed: boolean): void {
    this.busy.set(false);
    this.saveFailed.set(failed);

    if (this.confirmed) {
      this.apply(this.confirmed, true);
    } else {
      this.themeService.apply(this.current().theme);
    }
  }

  private apply(response: SettingsResponse, reopen: boolean): void {
    const { language, theme, resolvedLanguage } = response;

    this.confirmed = response;
    this.current.set({ language, theme });
    this.themeService.apply(theme);

    if (this.locale.split('-')[0] === resolvedLanguage) return;

    if (reopen) {
      try {
        const request = this.saveFailed() ? `${resolvedLanguage}-error` : resolvedLanguage;
        this.document.defaultView?.sessionStorage.setItem(reopenKey, request);
      } catch {
        // Switching locale also works when session storage is disabled.
      }
    }

    const location = this.document.location;
    const route = location.pathname.replace(/^\/(en|fr)(?=\/|$)/, '');

    location.replace(`/${resolvedLanguage}${route}${location.search}${location.hash}`);
  }
}
