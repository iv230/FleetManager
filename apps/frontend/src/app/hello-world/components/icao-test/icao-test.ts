import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { icaoInputPattern } from '@fleet-manager/contracts';
import { IcaoTestService } from '../../services/icao-test.service';

@Component({
  selector: 'app-icao-test',
  imports: [
    ReactiveFormsModule,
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
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  private readonly icaoTestService = inject(IcaoTestService);

  protected readonly form = this.formBuilder.group({
    icaoCode: ['', [Validators.required, Validators.pattern(icaoInputPattern)]],
  });

  protected readonly state = this.icaoTestService.state;
  protected readonly isBusy = this.icaoTestService.isBusy;

  protected isCodeMissing(): boolean {
    return this.form.controls.icaoCode.hasError('required');
  }

  protected submit(): void {
    if (this.isBusy()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.icaoTestService.save(this.form.getRawValue());
  }
}
