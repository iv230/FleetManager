import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { IcaoTest } from '../../components/icao-test/icao-test';
import { HelloWorldService } from '../../services/hello-world.service';

@Component({
  selector: 'app-hello-world',
  imports: [MatButtonModule, MatCardModule, IcaoTest],
  providers: [HelloWorldService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hello-world.html',
  styleUrl: './hello-world.scss',
})
export class HelloWorld {
  private readonly destroyRef = inject(DestroyRef);
  private readonly helloWorldService = inject(HelloWorldService);

  protected readonly isLoading = this.helloWorldService.isLoading;
  protected readonly hasError = this.helloWorldService.hasError;
  protected readonly message = this.helloWorldService.message;

  constructor() {
    this.reload();
  }

  protected endpoint(): string {
    return this.helloWorldService.endpoint;
  }

  protected reload(): void {
    if (this.isLoading()) return;

    this.helloWorldService.load().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
