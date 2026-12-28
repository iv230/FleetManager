import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import type { RouteOption } from '../../route-options';

@Component({
  selector: 'app-route-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './route-card.html',
  styleUrl: './route-card.scss',
})
export class RouteCard {
  readonly item = input.required<RouteOption>();
  readonly base = input.required<string>();
  readonly canSwap = input.required<boolean>();

  readonly swap = output<void>();

  protected readonly swapLabel = $localize`:@@view.swap:Swap departure and arrival`;
}
