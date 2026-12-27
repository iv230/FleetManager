import { computed, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly darkModeState = signal(
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );

  readonly darkMode = this.darkModeState.asReadonly();
  readonly colorScheme = computed(() => (this.darkMode() ? 'dark' : 'light'));

  setDarkMode(enabled: boolean): void {
    this.darkModeState.set(enabled);
  }
}
