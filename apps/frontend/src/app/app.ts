import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toolbar } from './core/components/toolbar/toolbar';
import { ThemeService } from './core/services/theme.service';
import { HelloWorld } from './hello-world/pages/hello-world/hello-world';

@Component({
  selector: 'app-root',
  imports: [Toolbar, HelloWorld],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '[style.color-scheme]': 'colorScheme()' },
})
export class App {
  private readonly themeService = inject(ThemeService);

  protected readonly colorScheme = this.themeService.colorScheme;
}
