import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable, LOCALE_ID, signal } from '@angular/core';
import {
  defaultSettings,
  settingsPath,
  settingsResponseSchema,
  type Settings,
} from '@fleet-manager/contracts';
import { firstValueFrom } from 'rxjs';
import { ThemeService } from './theme.service';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly locale = inject(LOCALE_ID);
  private readonly themeService = inject(ThemeService);

  private readonly current = signal<Settings>(defaultSettings);
  private readonly loadFailed = signal(false);

  readonly settings = this.current.asReadonly();
  readonly hasLoadError = this.loadFailed.asReadonly();

  async load(): Promise<void> {
    try {
      const response = await firstValueFrom(
        this.http.get<unknown>(settingsPath, { timeout: 5000 }),
      );
      this.apply(response);
      this.loadFailed.set(false);
    } catch {
      this.loadFailed.set(true);
      this.themeService.apply(this.current().theme);
    }
  }

  async save(settings: Settings): Promise<void> {
    const response = await firstValueFrom(
      this.http.put<unknown>(settingsPath, settings, { timeout: 5000 }),
    );
    this.apply(response);
  }

  private apply(response: unknown): void {
    const { language, theme, resolvedLanguage } = settingsResponseSchema.parse(response);
    this.current.set({ language, theme });
    this.themeService.apply(theme);

    if (this.locale.split('-')[0] === resolvedLanguage) return;

    const location = this.document.location;
    const route = location.pathname.replace(/^\/(en|fr)(?=\/|$)/, '');
    location.replace(`/${resolvedLanguage}${route}${location.search}${location.hash}`);
  }
}
