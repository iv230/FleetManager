import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  type OnChanges,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import type { Aircraft } from '../../../routes/compatible-aircraft';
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
  readonly fleetAvailable = input.required<boolean>();
  readonly choices = input.required<Aircraft[]>();
  readonly airframeId = input.required<string>();

  readonly airframeChange = output<string>();

  protected readonly form = this.fb.group({
    airframeId: this.fb.control(''),
  });

  protected readonly url = computed(() => {
    const { airline, route } = this.flight();
    const aircraft = this.choices().find((item) => item.airframe.id === this.airframeId());

    return dispatchUrl(airline, route, aircraft);
  });

  ngOnChanges(): void {
    const control = this.form.controls.airframeId;
    control.setValue(this.airframeId(), { emitEvent: false });

    if (this.choices().length) control.enable({ emitEvent: false });
    else control.disable({ emitEvent: false });
  }

  protected selectAirframe(): void {
    this.airframeChange.emit(this.form.controls.airframeId.value);
  }
}
