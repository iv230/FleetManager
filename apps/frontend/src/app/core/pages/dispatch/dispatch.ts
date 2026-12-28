import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AircraftTypeService } from '../../../catalog/services/aircraft-type.service';
import { AirframeService } from '../../../catalog/services/airframe.service';
import { compatibleAircraft, type Aircraft, type Fleet } from '../../../routes/compatible-aircraft';
import { DispatchPanel } from '../../../simbrief/components/dispatch-panel/dispatch-panel';
import { AirlineService } from '../../../catalog/services/airline.service';
import { NetworkService } from '../../../catalog/services/network.service';
import { RouteService } from '../../../catalog/services/route.service';
import { RouteCard } from '../../../routes/components/route-card/route-card';
import { readDispatch, saveDispatch } from './dispatch-state';
import { routeOptions, searchRoutes, type RouteOption } from '../../../routes/route-options';

@Component({
  selector: 'app-dispatch',
  host: { '(window:pagehide)': 'remember()' },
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
  templateUrl: './dispatch.html',
  styleUrl: './dispatch.scss',
})
export class Dispatch {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly destroyRef = inject(DestroyRef);
  private readonly airlineService = inject(AirlineService);
  private readonly networkService = inject(NetworkService);
  private readonly airframeService = inject(AirframeService);
  private readonly aircraftTypeService = inject(AircraftTypeService);
  private readonly routeService = inject(RouteService);

  protected readonly expanded = signal(true);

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

  protected readonly choices = computed(() => {
    const fleet = this.fleet();
    const item = this.selected();

    return fleet && item ? compatibleAircraft(fleet, item.network, item.route) : [];
  });

  protected readonly airframeId = linkedSignal<Aircraft[], string>({
    source: this.choices,
    computation: (choices, previous) =>
      choices.find((item) => item.airframe.id === previous?.value)?.airframe.id ?? '',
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

    effect(() => this.remember());
  }

  protected remember(): void {
    if (this.status() !== 'ready') return;

    const { airline, network, base, route } = this.filters();

    saveDispatch({
      airline: airline ?? '',
      network: network ?? '',
      base: base ?? '',
      routeId: this.selected()?.route.id ?? '',
      query: typeof route === 'string' ? route : '',
      airframeId: this.airframeId(),
      expanded: this.expanded(),
    });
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
          this.restore();
          this.status.set('ready');
        },
        error: () => this.status.set('error'),
      });
  }

  private restore(): void {
    const saved = readDispatch();

    if (!saved || !this.options().length) return;

    const controls = this.form.controls;
    this.setExpanded(saved.expanded || !!saved.routeId);

    if (!this.airlines().some((item) => item.id === saved.airline)) return;

    controls.airline.setValue(saved.airline);
    this.changeAirline();

    if (!this.networks().some((item) => item.id === saved.network)) return;

    controls.network.setValue(saved.network);
    this.changeNetwork();

    if (this.bases().includes(saved.base)) controls.base.setValue(saved.base);

    const flight = this.candidates().find((item) => item.route.id === saved.routeId);
    controls.route.setValue(flight ?? saved.query);

    if (flight) this.setExpanded(saved.expanded);
    if (
      flight &&
      (!this.fleet() || this.choices().some((item) => item.airframe.id === saved.airframeId))
    )
      this.chooseAirframe(saved.airframeId);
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

  protected setExpanded(expanded: boolean): void {
    this.expanded.set(expanded);
  }

  protected chooseAirframe(id: string): void {
    this.airframeId.set(id);
  }

  protected swap(): void {
    const reverse = this.reverseRoute();

    if (!reverse) return;

    this.form.controls.route.setValue(reverse);
    this.setExpanded(false);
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

    this.setExpanded(false);
  }

  protected reset(): void {
    this.form.reset();
    this.form.controls.network.disable();
    this.form.controls.base.disable();
    this.form.controls.route.disable();
    this.setExpanded(true);
  }
}
