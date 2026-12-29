import { CdkOverlayOrigin } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatTabLink, MatTabNav, type MatTabNavPanel } from '@angular/material/tabs';
import { MatToolbar } from '@angular/material/toolbar';
import { isActive, Router, RouterLink } from '@angular/router';
import { from } from 'rxjs';
import { SettingsService } from '../../services/settings.service';
import { SettingsPopover } from '../settings-popover/settings-popover';

@Component({
  selector: 'app-toolbar',
  imports: [
    MatToolbar,
    MatTabNav,
    MatTabLink,
    RouterLink,
    MatIconButton,
    MatIcon,
    CdkOverlayOrigin,
    SettingsPopover,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.html',
  styleUrl: './toolbar.scss',
})
export class Toolbar {
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly settingsService = inject(SettingsService);

  readonly panel = input.required<MatTabNavPanel>();

  protected readonly dispatchActive = isActive('/dispatch', this.router);
  protected readonly editActive = isActive('/edit', this.router);

  protected readonly settingsOpen = signal(this.settingsService.consumeReopenRequest());
  protected readonly settingsBusy = this.settingsService.isBusy;

  protected openAbout(): void {
    from(import('../about-dialog/about-dialog'))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ AboutDialog }) => {
        if (this.dialog.getDialogById('about')) return;

        this.dialog.open(AboutDialog, {
          id: 'about',
          width: '560px',
          maxWidth: '94vw',
          maxHeight: '92dvh',
          autoFocus: 'dialog',
        });
      });
  }

  protected toggleSettings(): void {
    if (!this.settingsBusy()) this.settingsOpen.update((open) => !open);
  }

  protected closeSettings(): void {
    this.settingsOpen.set(false);
  }
}
