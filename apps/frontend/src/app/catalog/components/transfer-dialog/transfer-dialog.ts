import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
  LOCALE_ID,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { type CatalogFile, catalogKeys } from '@fleet-manager/contracts';
import { failure, type CatalogFailure } from '../../catalog';
import { CatalogTransferService } from '../../services/catalog-transfer.service';
import { CatalogError } from '../catalog-error/catalog-error';

export type TransferData = { file: CatalogFile } | { snapshots: string[] };

@Component({
  selector: 'app-transfer-dialog',
  imports: [
    CatalogError,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './transfer-dialog.html',
  styles:
    '.app-floating-panel { border-radius: var(--mat-sys-corner-extra-large); } mat-form-field { width:100%; }',
})
export class TransferDialog {
  private readonly data = inject<TransferData>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialogRef<TransferDialog, boolean>);
  private readonly service = inject(CatalogTransferService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  private readonly dates = new Intl.DateTimeFormat(inject(LOCALE_ID), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });

  protected readonly file = 'file' in this.data ? this.data.file : null;

  protected readonly count = catalogKeys.reduce(
    (n, key) => n + (this.file?.[key].items.length ?? 0),
    0,
  );

  protected readonly backups =
    'snapshots' in this.data
      ? this.data.snapshots.map((id) => ({ id, label: this.dates.format(Number(id)) }))
      : [];

  protected readonly form = this.fb.group({
    id: this.fb.control('', this.file ? [] : [Validators.required]),
  });

  protected readonly busy = signal(false);
  protected readonly error = signal<CatalogFailure | null>(null);

  protected confirm(): void {
    if (this.busy()) return;

    if (!this.form.valid || (this.file && !this.count)) return;

    this.dialog.disableClose = true;
    this.busy.set(true);
    this.error.set(null);
    const action = this.file
      ? this.service.importJson(this.file)
      : this.service.restore(this.form.controls.id.value);
    action.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.dialog.close(true),
      error: (error: unknown) => {
        this.busy.set(false);
        this.dialog.disableClose = false;
        const problem = failure(error);
        this.error.set(
          this.file
            ? problem
            : {
                ...problem,
                message: $localize`:@@catalog.restoreFailed:Could not restore this backup. Check the details or select another backup.`,
              },
        );
      },
    });
  }
}
