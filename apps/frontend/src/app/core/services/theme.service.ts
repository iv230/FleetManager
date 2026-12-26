import { computed, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly darkMode = signal(window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  readonly colorScheme = computed(() => (this.darkMode() ? 'dark' : 'light'));
}
