import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { helloPath, helloResponseSchema, type HelloResponse } from '@fleet-manager/contracts';

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, MatCardModule, MatSlideToggleModule, MatToolbarModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  host: { '[style.color-scheme]': "darkMode() ? 'dark' : 'light'" },
})
export class App {
  protected readonly darkMode = signal(
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );
  protected readonly endpoint = helloPath;
  protected readonly greeting = httpResource<HelloResponse>(
    () => ({ url: this.endpoint, timeout: 5000 }),
    { parse: (value) => helloResponseSchema.parse(value) },
  );
}
