import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import brands from '../../data/airline-brands.json';
import type { RouteOption } from '../../route-options';

const directory: Record<string, string[]> = brands;

@Component({
  selector: 'app-route-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './route-card.html',
  styleUrl: './route-card.scss',
})
export class RouteCard {
  private readonly regions = new Intl.DisplayNames(inject(LOCALE_ID), { type: 'region' });

  readonly item = input.required<RouteOption>();
  readonly base = input.required<string>();
  readonly canSwap = input.required<boolean>();

  readonly swap = output<void>();

  protected readonly brand = computed(() => {
    const [country, logo] = directory[this.item().airline.icaoCode] ?? [];
    return { country, logo };
  });

  protected countryName(code: string): string {
    return this.regions.of(code) ?? code;
  }

  protected readonly swapLabel = $localize`:@@view.swap:Swap departure and arrival`;
}
