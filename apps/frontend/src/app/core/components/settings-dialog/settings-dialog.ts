import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { SettingsService } from '../../services/settings.service';

@Component({
  selector: 'app-settings-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-dialog.html',
  styleUrl: './settings-dialog.scss',
})
export class SettingsDialog {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly dialogRef = inject(MatDialogRef<SettingsDialog>);
  private readonly settingsService = inject(SettingsService);

  protected readonly form = this.fb.group({
    theme: this.fb.control(this.settingsService.settings().theme, Validators.required),
    language: this.fb.control(this.settingsService.settings().language, Validators.required),
  });

  protected readonly hasLoadError = this.settingsService.hasLoadError;
  protected readonly busy = signal(false);
  protected readonly saveFailed = signal(false);

  protected canSubmit(): boolean {
    return this.form.valid && !this.busy() && !this.hasLoadError();
  }

  protected async retry(): Promise<void> {
    this.busy.set(true);
    await this.settingsService.load();
    this.form.reset(this.settingsService.settings());
    this.busy.set(false);
  }

  protected async submit(): Promise<void> {
    if (!this.canSubmit()) return;

    this.saveFailed.set(false);
    this.busy.set(true);
    this.dialogRef.disableClose = true;
    this.form.disable();

    try {
      await this.settingsService.save(this.form.getRawValue());
      this.dialogRef.close();
    } catch {
      this.form.enable();
      this.saveFailed.set(true);
    } finally {
      this.dialogRef.disableClose = false;
      this.busy.set(false);
    }
  }
}
