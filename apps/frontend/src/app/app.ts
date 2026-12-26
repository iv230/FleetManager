import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Toolbar } from './core/components/toolbar/toolbar';
import { ThemeService } from './core/services/theme.service';
import { HelloWorld } from './features/hello-world/hello-world';

@Component({
  selector: 'app-root',
  imports: [Toolbar, HelloWorld],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '[style.color-scheme]': 'theme.colorScheme()' },
})
export class App {
  protected readonly theme = inject(ThemeService);
}
