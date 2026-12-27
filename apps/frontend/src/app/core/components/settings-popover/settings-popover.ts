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
  model,
  output,
  signal,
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
  readonly busy = model(false);

  readonly closed = output<void>();

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  protected readonly positions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 16 },
  ];

  protected readonly form = this.fb.group({
    theme: this.fb.control(this.settingsService.settings().theme, Validators.required),
    language: this.fb.control(this.settingsService.settings().language, Validators.required),
  });

  protected readonly hasLoadError = this.settingsService.hasLoadError;
  protected readonly saveFailed = signal(false);

  constructor() {
    afterNextRender(() => this.title().nativeElement.focus());
  }

  protected close(restoreFocus = true): void {
    if (this.busy()) return;

    this.closed.emit();
    if (restoreFocus) this.origin().elementRef.nativeElement.focus();
  }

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
    this.form.disable();

    try {
      await this.settingsService.save(this.form.getRawValue());
    } catch {
      this.form.enable();
      this.saveFailed.set(true);
      return;
    } finally {
      this.busy.set(false);
    }

    this.close();
  }
}
