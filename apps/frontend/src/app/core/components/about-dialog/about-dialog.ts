import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, isDevMode, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIcon } from '@angular/material/icon';
import { catchError, of, Subject, switchMap } from 'rxjs';
import config from '../../../../../../desktop/tauri.conf.json';
import {
  artworkNotices,
  type Notice,
  NoticeService,
  softwareNotices,
} from '../../services/notice.service';

@Component({
  selector: 'app-about-dialog',
  imports: [NgTemplateOutlet, MatButtonModule, MatDialogModule, MatExpansionModule, MatIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about-dialog.html',
  styleUrl: './about-dialog.scss',
})
export class AboutDialog {
  private readonly service = inject(NoticeService);
  private readonly requests = new Subject<Notice>();

  protected readonly version = config.version;
  protected readonly artwork = Object.keys(artworkNotices) as Notice[];

  protected readonly software = (isDevMode()
    ? ['Material Icons']
    : Object.keys(softwareNotices)) as Notice[];

  protected readonly selected = signal<Notice | null>(null);
  protected readonly text = signal<string | null>(null);

  constructor() {
    this.requests
      .pipe(
        switchMap((name) => this.service.read(name).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((text) => this.text.set(text));
  }

  protected show(name: Notice): void {
    if (this.selected() === name) {
      this.selected.set(null);
      return;
    }

    this.selected.set(name);
    this.text.set('');
    this.requests.next(name);
  }
}
