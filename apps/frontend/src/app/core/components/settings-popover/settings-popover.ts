import {
  CdkConnectedOverlay,
  type CdkOverlayOrigin,
  type ConnectedPosition,
} from '@angular/cdk/overlay';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import type { Settings } from '@fleet-manager/contracts';
import { catchError, concatMap, EMPTY, filter, map, of, tap } from 'rxjs';
import { SettingsService } from '../../services/settings.service';

@Component({
  selector: 'app-settings-popover',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    CdkConnectedOverlay,
    MatFormFieldModule,
    MatSelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-popover.html',
  styleUrl: './settings-popover.scss',
})
export class SettingsPopover {
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly settingsService = inject(SettingsService);

  readonly origin = input.required<CdkOverlayOrigin>();

  readonly closed = output<void>();

  private readonly title = viewChild.required('title', { read: ElementRef<HTMLElement> });

  private latest?: Settings;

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

    this.form.valueChanges
      .pipe(
        filter(() => this.form.valid && !this.hasLoadError()),
        map(() => this.form.getRawValue()),
        tap((settings) => {
          this.latest = settings;
          this.settingsService.preview(settings.theme);
        }),
        concatMap((settings) => {
          // Skip selections superseded while a previous write was in flight.
          if (settings !== this.latest) return EMPTY;

          return this.settingsService.save(settings).pipe(
            catchError(() => of(null)),
            filter(() => settings === this.latest),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((response) => {
        this.settingsService.finishSave(response === null);
        if (this.saveFailed()) this.resetForm();
      });
  }

  protected close(restoreFocus = true): void {
    if (this.busy()) return;

    this.closed.emit();
    if (restoreFocus) this.origin().elementRef.nativeElement.focus();
  }

  protected retry(): void {
    this.settingsService
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.resetForm());
  }

  private resetForm(): void {
    this.form.reset(this.settingsService.settings(), { emitEvent: false });
  }
}
