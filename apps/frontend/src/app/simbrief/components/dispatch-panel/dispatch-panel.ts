import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import type { AircraftType } from '@fleet-manager/contracts';
import type { Aircraft } from '../../../routes/compatible-aircraft';
import type { RouteOption } from '../../../routes/route-options';
import { dispatchUrl } from '../../dispatch-url';

@Component({
  selector: 'app-dispatch-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './dispatch-panel.html',
  styleUrl: './dispatch-panel.scss',
})
export class DispatchPanel {
  readonly flight = input.required<RouteOption>();
  readonly aircraft = input.required<Aircraft | undefined>();
  readonly type = input.required<AircraftType | undefined>();
  readonly fleetAvailable = input.required<boolean>();
  readonly hasAircraft = input.required<boolean>();

  protected readonly url = computed(() => {
    const { airline, route } = this.flight();
    return dispatchUrl(airline, route, this.aircraft(), this.type());
  });
}
