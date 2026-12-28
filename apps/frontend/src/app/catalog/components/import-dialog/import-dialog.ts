import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import type { Catalog } from '@fleet-manager/contracts';
import { failure, type Key, type Section } from '../../catalog';

export interface ImportData {
  group: Section;
  document: Catalog[Key];
}

@Component({
  selector: 'app-import-dialog',
  imports: [MatButtonModule, MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './import-dialog.html',
  styles: '.app-floating-panel { border-radius: var(--mat-sys-corner-extra-large); }',
})
export class ImportDialog {
  private readonly data = inject<ImportData>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialogRef<ImportDialog, boolean>);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly title = this.data.group.title;
  protected readonly count = this.data.document.items.length;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected confirm(): void {
    if (this.busy() || !this.count) return;

    this.busy.set(true);
    this.dialog.disableClose = true;
    this.error.set('');

    this.data.group
      .importJson(this.data.document)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.dialog.close(true),
        error: (error: unknown) => {
          this.busy.set(false);
          this.dialog.disableClose = false;
          this.error.set(failure(error));
        },
      });
  }
}
