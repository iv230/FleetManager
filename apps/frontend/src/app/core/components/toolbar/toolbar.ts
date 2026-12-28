import { CdkOverlayOrigin } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTabLink, MatTabNav, type MatTabNavPanel } from '@angular/material/tabs';
import { MatToolbar } from '@angular/material/toolbar';
import { isActive, Router, RouterLink } from '@angular/router';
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
  private readonly router = inject(Router);
  private readonly settingsService = inject(SettingsService);

  readonly panel = input.required<MatTabNavPanel>();

  protected readonly dispatchActive = isActive('/dispatch', this.router);
  protected readonly editActive = isActive('/edit', this.router);
  protected readonly helloActive = isActive('/hello-world', this.router);

  protected readonly settingsOpen = signal(this.settingsService.consumeReopenRequest());
  protected readonly settingsBusy = this.settingsService.isBusy;

  protected toggleSettings(): void {
    if (!this.settingsBusy()) this.settingsOpen.update((open) => !open);
  }

  protected closeSettings(): void {
    this.settingsOpen.set(false);
  }
}
