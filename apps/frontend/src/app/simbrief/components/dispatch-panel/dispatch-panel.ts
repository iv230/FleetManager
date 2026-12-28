import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type OnChanges,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { compatibleAircraft, type Fleet } from '../../../routes/compatible-aircraft';
import type { RouteOption } from '../../../routes/route-options';
import { dispatchUrl } from '../../dispatch-url';

@Component({
  selector: 'app-dispatch-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatIconModule, MatSelectModule],
  templateUrl: './dispatch-panel.html',
  styleUrl: './dispatch-panel.scss',
})
export class DispatchPanel implements OnChanges {
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly flight = input.required<RouteOption>();
  readonly fleet = input.required<Fleet | null>();

  protected readonly form = this.fb.group({
    airframeId: this.fb.control(''),
  });

  private readonly selectedId = toSignal(this.form.controls.airframeId.valueChanges, {
    initialValue: '',
  });

  protected readonly choices = computed(() => {
    const fleet = this.fleet();
    const { network, route } = this.flight();

    return fleet ? compatibleAircraft(fleet, network, route) : [];
  });

  protected readonly url = computed(() => {
    const { airline, route } = this.flight();
    const aircraft = this.choices().find((item) => item.airframe.id === this.selectedId());

    return dispatchUrl(airline, route, aircraft);
  });

  ngOnChanges(): void {
    const control = this.form.controls.airframeId;
    const choices = this.choices();

    if (control.value && !choices.some((item) => item.airframe.id === control.value)) {
      control.reset();
    }

    if (choices.length) control.enable({ emitEvent: false });
    else control.disable({ emitEvent: false });
  }
}
