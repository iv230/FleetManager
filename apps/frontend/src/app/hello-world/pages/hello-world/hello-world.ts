import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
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
  private readonly helloWorldService = inject(HelloWorldService);

  protected readonly isLoading = this.helloWorldService.isLoading;
  protected readonly hasError = this.helloWorldService.hasError;
  protected readonly message = this.helloWorldService.message;

  protected endpoint(): string {
    return this.helloWorldService.endpoint;
  }

  protected reload(): void {
    this.helloWorldService.reload();
  }
}
