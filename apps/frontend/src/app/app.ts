import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabNavPanel } from '@angular/material/tabs';
import { RouterOutlet } from '@angular/router';
import { Toolbar } from './core/components/toolbar/toolbar';

@Component({
  selector: 'app-root',
  imports: [Toolbar, MatTabNavPanel, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
