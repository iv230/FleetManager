import { DOCUMENT, inject, Injectable } from '@angular/core';
import type { Settings } from '@fleet-manager/contracts';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  apply(theme: Settings['theme']): void {
    // Material overlays are attached outside the application root.
    this.document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : theme;
  }
}
