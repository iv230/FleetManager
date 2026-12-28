import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule, MatExpansionPanel } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AircraftTypeService } from '../../../catalog/services/aircraft-type.service';
import { AirframeService } from '../../../catalog/services/airframe.service';
import type { Fleet } from '../../../routes/compatible-aircraft';
import { DispatchPanel } from '../../../simbrief/components/dispatch-panel/dispatch-panel';
import { AirlineService } from '../../../catalog/services/airline.service';
import { NetworkService } from '../../../catalog/services/network.service';
import { RouteService } from '../../../catalog/services/route.service';
import { RouteCard } from '../../../routes/components/route-card/route-card';
import { routeOptions, searchRoutes, type RouteOption } from '../../../routes/route-options';

@Component({
  selector: 'app-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatInputModule,
    MatButtonModule,
    MatExpansionModule,
    MatIconModule,
    MatSelectModule,
    RouteCard,
    DispatchPanel,
    RouterLink,
  ],
  templateUrl: './view.html',
  styleUrl: './view.scss',
})
export class View {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly destroyRef = inject(DestroyRef);
  private readonly airlineService = inject(AirlineService);
  private readonly networkService = inject(NetworkService);
  private readonly airframeService = inject(AirframeService);
  private readonly aircraftTypeService = inject(AircraftTypeService);
  private readonly routeService = inject(RouteService);

  private readonly panel = viewChild.required(MatExpansionPanel);

  protected readonly form = this.fb.group({
    airline: this.fb.control(''),
    network: this.fb.control({ value: '', disabled: true }),
    base: this.fb.control({ value: '', disabled: true }),
    route: this.fb.control<string | RouteOption>({ value: '', disabled: true }),
  });

  private readonly filters = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly fleet = signal<Fleet | null>(null);
  protected readonly options = signal<RouteOption[]>([]);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  protected readonly airlines = computed(() => [
    ...new Set(this.options().map((item) => item.airline)),
  ]);

  private readonly companyRoutes = computed(() =>
    this.options().filter(
      (item) => !this.filters().airline || item.airline.id === this.filters().airline,
    ),
  );

  protected readonly networks = computed(() => [
    ...new Set(this.companyRoutes().map((item) => item.network)),
  ]);

  private readonly networkRoutes = computed(() =>
    this.companyRoutes().filter(
      (item) => !this.filters().network || item.network.id === this.filters().network,
    ),
  );

  protected readonly bases = computed(() => [
    ...new Set(this.networkRoutes().flatMap((item) => item.bases)),
  ]);

  protected readonly candidates = computed(() => {
    const base = this.filters().base;

    return this.networkRoutes().filter((item) => !base || item.bases.includes(base));
  });

  protected readonly matches = computed(() => {
    const value = this.filters().route;

    return typeof value === 'string' && value
      ? searchRoutes(this.candidates(), value)
      : this.candidates();
  });

  protected readonly selected = computed(() => {
    const value = this.filters().route;

    return typeof value === 'object' ? value : undefined;
  });

  protected readonly reverseRoute = computed(() => {
    const route = this.selected()?.route;

    if (!route?.routePairId) return undefined;

    return this.candidates().find(
      ({ route: other }) =>
        other.id !== route.id &&
        other.routePairId === route.routePairId &&
        other.networkId === route.networkId &&
        other.departureIcao === route.arrivalIcao &&
        other.arrivalIcao === route.departureIcao,
    );
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.status.set('loading');

    forkJoin({
      airlines: this.airlineService.list(),
      networks: this.networkService.list(),
      routes: this.routeService.list(),
      fleet: forkJoin({
        airframes: this.airframeService.list(),
        types: this.aircraftTypeService.list(),
      }).pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ airlines, networks, routes, fleet }) => {
          this.fleet.set(fleet);
          this.options.set(routeOptions(airlines, networks, routes));
          this.status.set('ready');
        },
        error: () => this.status.set('error'),
      });
  }

  protected changeAirline(): void {
    this.form.controls.network.reset({ value: '', disabled: false });
    this.form.controls.base.reset({ value: '', disabled: true });
    this.form.controls.route.reset({ value: '', disabled: true });
  }

  protected changeNetwork(): void {
    this.form.controls.base.reset({ value: '', disabled: !this.bases().length });
    this.form.controls.route.reset({ value: '', disabled: false });
  }

  protected changeBase(): void {
    this.form.controls.route.reset();
  }

  protected displayRoute(value: string | RouteOption | null): string {
    return typeof value === 'string' ? value : (value?.label ?? '');
  }

  protected collapse(): void {
    this.panel().close();
  }

  protected swap(): void {
    const reverse = this.reverseRoute();

    if (!reverse) return;

    this.form.controls.route.setValue(reverse);
    this.collapse();
  }

  protected randomize(): void {
    const choices = this.matches();
    const item = choices[Math.floor(Math.random() * choices.length)];

    if (!item || this.selected()) return;

    this.form.enable({ emitEvent: false });
    this.form.setValue({
      airline: item.airline.id,
      network: item.network.id,
      base: this.form.controls.base.value || item.bases[0] || '',
      route: item,
    });

    if (!this.bases().length) this.form.controls.base.disable();

    this.collapse();
  }

  protected reset(): void {
    this.form.reset();
    this.form.controls.network.disable();
    this.form.controls.base.disable();
    this.form.controls.route.disable();
    this.panel().open();
  }
}
