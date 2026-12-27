import {
  CdkConnectedOverlay,
  type CdkOverlayOrigin,
  type ConnectedPosition,
} from '@angular/cdk/overlay';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { SettingsService } from '../../services/settings.service';

@Component({
  selector: 'app-settings-popover',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    CdkConnectedOverlay,
    MatFormFieldModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-popover.html',
  styleUrl: './settings-popover.scss',
})
export class SettingsPopover {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly settingsService = inject(SettingsService);

  readonly origin = input.required<CdkOverlayOrigin>();

  readonly closed = output<void>();

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  protected readonly positions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 16 },
  ];

  protected readonly form = this.fb.group({
    theme: this.fb.control(this.settingsService.settings().theme, Validators.required),
    language: this.fb.control(this.settingsService.settings().language, Validators.required),
  });

  protected readonly busy = this.settingsService.isBusy;
  protected readonly hasLoadError = this.settingsService.hasLoadError;
  protected readonly saveFailed = this.settingsService.hasSaveError;

  constructor() {
    afterNextRender(() => this.title().nativeElement.focus());
  }

  protected close(restoreFocus = true): void {
    if (this.busy()) return;

    this.closed.emit();
    if (restoreFocus) this.origin().elementRef.nativeElement.focus();
  }

  protected async retry(): Promise<void> {
    await this.settingsService.load();
    this.form.reset(this.settingsService.settings());
  }

  protected async save(): Promise<void> {
    if (!this.form.valid || this.hasLoadError()) return;

    await this.settingsService.save(this.form.getRawValue());
    if (this.saveFailed()) this.form.reset(this.settingsService.settings());
  }
}
