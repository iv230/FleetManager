import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import type { AircraftType } from '@fleet-manager/contracts';
import type { Aircraft } from '../../../routes/compatible-aircraft';
import type { RouteOption } from '../../../routes/route-options';
import { dispatchUrl } from '../../dispatch-url';

@Component({
  selector: 'app-dispatch-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatSelectModule],
  templateUrl: './dispatch-panel.html',
  styleUrl: './dispatch-panel.scss',
})
export class DispatchPanel {
  readonly flight = input.required<RouteOption>();
  readonly aircraft = input.required<Aircraft | undefined>();
  readonly type = input.required<AircraftType | undefined>();
  readonly fleetAvailable = input.required<boolean>();
  readonly choices = input.required<Aircraft[]>();
  readonly aircraftSelected = output<string>();

  protected readonly url = computed(() => {
    const { airline, route } = this.flight();
    return dispatchUrl(airline, route, this.aircraft(), this.type());
  });
}
