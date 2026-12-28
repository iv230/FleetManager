import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { icaoInputPattern } from '@fleet-manager/contracts';
import { IcaoCodeDirective } from '../../../core/directives/icao-code.directive';
import { IcaoTestService } from '../../services/icao-test.service';

@Component({
  selector: 'app-icao-test',
  imports: [
    ReactiveFormsModule,
    IcaoCodeDirective,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  providers: [IcaoTestService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './icao-test.html',
  styleUrl: './icao-test.scss',
})
export class IcaoTest {
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly icaoTestService = inject(IcaoTestService);

  protected readonly form = this.fb.group({
    icaoCode: this.fb.control('', [Validators.required, Validators.pattern(icaoInputPattern)]),
  });

  protected readonly state = this.icaoTestService.state;
  protected readonly isBusy = this.icaoTestService.isBusy;

  constructor() {
    this.icaoTestService.load().pipe(takeUntilDestroyed()).subscribe();
  }

  protected isCodeMissing(): boolean {
    return this.form.controls.icaoCode.hasError('required');
  }

  protected canSubmit(): boolean {
    return this.form.valid && !this.isBusy();
  }

  protected submit(): void {
    if (!this.canSubmit()) {
      this.form.markAllAsTouched();
      return;
    }

    this.icaoTestService
      .save(this.form.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
