import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatTabLink, MatTabNav, type MatTabNavPanel } from '@angular/material/tabs';
import { MatToolbar } from '@angular/material/toolbar';
import { isActive, Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-toolbar',
  imports: [MatToolbar, MatTabNav, MatTabLink, RouterLink, MatIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.html',
  styleUrl: './toolbar.scss',
})
export class Toolbar {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  readonly panel = input.required<MatTabNavPanel>();

  protected readonly viewActive = isActive('/view', this.router);
  protected readonly editActive = isActive('/edit', this.router);
  protected readonly helloActive = isActive('/hello-world', this.router);

  protected async openSettings(): Promise<void> {
    const { SettingsDialog } = await import('../settings-dialog/settings-dialog');
    if (this.dialog.getDialogById('settings')) return;

    this.dialog.open(SettingsDialog, {
      id: 'settings',
      width: '360px',
      maxWidth: 'calc(100vw - 32px)',
    });
  }
}
