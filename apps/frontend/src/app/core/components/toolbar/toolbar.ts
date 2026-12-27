import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-toolbar',
  imports: [MatSlideToggleModule, MatToolbarModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.html',
  styleUrl: './toolbar.scss',
})
export class Toolbar {
  private readonly themeService = inject(ThemeService);

  protected readonly darkMode = this.themeService.darkMode;

  protected setDarkMode(enabled: boolean): void {
    this.themeService.setDarkMode(enabled);
  }
}
