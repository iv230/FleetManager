import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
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
import { catchError, forkJoin, map, of } from 'rxjs';
import { AircraftTypeService } from '../../../catalog/services/aircraft-type.service';
import { AirframeService } from '../../../catalog/services/airframe.service';
import {
  aircraftList,
  allowedTypes,
  compatible,
  filterRoutes,
  type Filters,
  type Fleet,
} from '../../../routes/compatible-aircraft';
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
    network: this.fb.control(''),
    base: this.fb.control(''),
    typeId: this.fb.control(''),
    airframeId: this.fb.control(''),
    route: this.fb.control<string | RouteOption>(''),
  });

  private readonly filters = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly fleet = signal<Fleet | null>(null);
  protected readonly options = signal<RouteOption[]>([]);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  private readonly aircraft = computed(() => aircraftList(this.fleet()));

  protected readonly chosen = computed(() =>
    this.aircraft().find((item) => item.airframe.id === this.filters().airframeId),
  );

  protected readonly selected = computed(() => {
    const value = this.filters().route;
    return typeof value === 'object' ? value : undefined;
  });

  protected readonly airlines = computed(() => [
    ...new Set(this.available('airline').map((item) => item.airline)),
  ]);

  protected readonly company = computed(() => {
    const { airline, network } = this.filters();
    const id = airline || this.chosen()?.airframe.airlineId || this.selected()?.airline.id;
    return this.options().find((item) =>
      id ? item.airline.id === id : item.network.id === network,
    )?.airline;
  });

  protected readonly networks = computed(() => [
    ...new Map(this.available('network').map((item) => [item.network.id, item])).values(),
  ]);

  protected readonly currentNetwork = computed(
    () =>
      this.selected()?.network ??
      this.options().find((item) => item.network.id === this.filters().network)?.network,
  );

  protected readonly bases = computed(() => [
    ...new Set(this.available('base').flatMap((item) => item.bases)),
  ]);

  protected readonly types = computed(() => {
    const allowed = new Set(this.available('typeId').flatMap(allowedTypes));
    const chosen = this.chosen();
    return (
      this.fleet()?.types.filter(
        (type) => allowed.has(type.id) && (!chosen || chosen.type.id === type.id),
      ) ?? []
    );
  });

  protected readonly choices = computed(() => {
    const routes = this.available('airframeId');
    const type = this.filters().typeId;
    return this.aircraft().filter(
      (item) => (!type || item.type.id === type) && routes.some((route) => compatible(route, item)),
    );
  });

  protected readonly selectedType = computed(
    () => this.chosen()?.type ?? this.types().find((type) => type.id === this.filters().typeId),
  );

  protected readonly matches = computed(() => {
    const route = this.filters().route;
    const items = this.available('route');
    return typeof route === 'string' && route ? searchRoutes(items, route) : items;
  });

  private readonly pairs = computed(() => {
    const first = new Map<string, RouteOption>();
    const opposite = new Map<string, RouteOption>();

    for (const item of this.options()) {
      const { route } = item;
      if (!route.routePairId) continue;

      const other = first.get(route.routePairId);
      if (!other) {
        first.set(route.routePairId, item);
      } else if (
        other.route.networkId === route.networkId &&
        other.route.departureIcao === route.arrivalIcao &&
        other.route.arrivalIcao === route.departureIcao
      ) {
        opposite.set(route.id, other);
        opposite.set(other.route.id, item);
      }
    }

    return opposite;
  });

  protected readonly reverseRoute = computed(() => {
    const item = this.selected();
    return item && this.pairs().get(item.route.id);
  });

  protected readonly randomOptions = computed(() => {
    const { base } = this.filters();
    return this.matches().filter(({ route, bases }) => {
      const origin = base || bases[0];
      return !origin || route.departureIcao === origin || !this.pairs().has(route.id);
    });
  });

  constructor() {
    this.load();

    effect(() => this.remember());
  }

  private available(except: keyof Filters) {
    const filters = this.filters();
    return filterRoutes(
      this.options(),
      this.fleet() ? filters : { ...filters, typeId: '' },
      this.chosen(),
      except,
    );
  }

  protected remember(): void {
    if (this.status() !== 'ready') return;

    const { airline, network, base, route, typeId, airframeId } = this.filters();

    saveDispatch({
      airline,
      network,
      base,
      routeId: this.selected()?.route.id ?? '',
      query: typeof route === 'string' ? route : '',
      typeId,
      airframeId,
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
    const flight = this.options().find((item) => item.route.id === saved.routeId);
    this.setExpanded(saved.routeId && !flight ? true : saved.expanded);

    if (flight) controls.route.setValue(flight);
    if (this.airlines().some((item) => item.id === saved.airline))
      controls.airline.setValue(saved.airline);
    if (this.networks().some((item) => item.network.id === saved.network))
      controls.network.setValue(saved.network);
    if (this.bases().includes(saved.base)) controls.base.setValue(saved.base);

    if (!this.fleet() || this.types().some((item) => item.id === saved.typeId))
      controls.typeId.setValue(saved.typeId ?? '');
    if (!this.fleet() || this.choices().some((item) => item.airframe.id === saved.airframeId))
      controls.airframeId.setValue(saved.airframeId);

    if (!flight) controls.route.setValue(saved.query);
  }

  protected displayRoute(value: string | RouteOption | null): string {
    return typeof value === 'string' ? value : (value?.label ?? '');
  }

  protected setExpanded(expanded: boolean): void {
    this.expanded.set(expanded);
  }

  protected swap(): void {
    const reverse = this.reverseRoute();

    if (!reverse) return;

    const aircraft = this.chosen();
    if (aircraft && !compatible(reverse, aircraft)) this.form.controls.airframeId.reset();
    if (!allowedTypes(reverse).includes(this.filters().typeId)) this.form.controls.typeId.reset();

    this.form.controls.route.setValue(reverse);
    this.setExpanded(false);
  }

  protected randomize(): void {
    const choices = this.randomOptions();
    const item = choices[Math.floor(Math.random() * choices.length)];

    if (!item || this.selected()) return;

    const { typeId, airframeId } = this.filters();
    const candidates =
      typeId && !airframeId ? this.choices().filter((aircraft) => compatible(item, aircraft)) : [];
    const picked = candidates.length
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : undefined;

    this.form.patchValue({
      airframeId: picked?.airframe.id ?? airframeId,
      airline: item.airline.id,
      network: item.network.id,
      base: this.form.controls.base.value || item.bases[0] || '',
      route: item,
    });

    this.setExpanded(false);
  }

  protected reset(): void {
    this.form.reset();
    this.setExpanded(true);
  }
}
