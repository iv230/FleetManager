import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable, LOCALE_ID, signal } from '@angular/core';
import {
  defaultSettings,
  settingsPath,
  settingsResponseSchema,
  type Settings,
  type SettingsResponse,
} from '@fleet-manager/contracts';
import { firstValueFrom } from 'rxjs';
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

  private pending: Settings | undefined;
  private writing: Promise<void> | undefined;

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

  async load(): Promise<void> {
    this.busy.set(true);
    try {
      const response = await firstValueFrom(
        this.http.get<unknown>(settingsPath, { timeout: 5000 }),
      );
      this.apply(settingsResponseSchema.parse(response), false);
      this.loadFailed.set(false);
    } catch {
      this.loadFailed.set(true);
      this.themeService.apply(this.current().theme);
    } finally {
      this.busy.set(false);
    }
  }

  save(settings: Settings): Promise<void> {
    this.saveFailed.set(false);
    this.themeService.apply(settings.theme);
    this.pending = settings;
    this.writing ??= this.savePending();
    return this.writing;
  }

  private async savePending(): Promise<void> {
    this.busy.set(true);
    let confirmed: SettingsResponse | undefined;
    try {
      // Only the latest selection needs to follow an in-flight write.
      while (this.pending) {
        const next = this.pending;
        this.pending = undefined;
        try {
          const response = await firstValueFrom(
            this.http.put<unknown>(settingsPath, next, { timeout: 5000 }),
          );
          confirmed = settingsResponseSchema.parse(response);
        } catch {
          if (!this.pending) this.saveFailed.set(true);
        }
      }

      if (confirmed) {
        this.apply(confirmed, true);
      } else {
        this.themeService.apply(this.current().theme);
      }
    } finally {
      this.writing = undefined;
      this.busy.set(false);
    }
  }

  private apply(response: SettingsResponse, reopen: boolean): void {
    const { language, theme, resolvedLanguage } = response;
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
