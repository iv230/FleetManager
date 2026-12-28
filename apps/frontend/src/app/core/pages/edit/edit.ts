import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { catalogResources as resources } from '@fleet-manager/contracts';
import { forkJoin } from 'rxjs';
import {
  failure,
  label,
  parseImport,
  section,
  type Field,
  type Lists,
  type Row,
  type Section,
} from '../../../catalog/catalog';
import {
  CatalogDialog,
  type DialogData,
  type DialogResult,
  type Operation,
} from '../../../catalog/components/catalog-dialog/catalog-dialog';
import { AircraftTypeService } from '../../../catalog/services/aircraft-type.service';
import { AirframeService } from '../../../catalog/services/airframe.service';
import { AirlineService } from '../../../catalog/services/airline.service';
import { AirportService } from '../../../catalog/services/airport.service';
import { NetworkService } from '../../../catalog/services/network.service';
import { RouteService } from '../../../catalog/services/route.service';

const maxImportSize = 5 * 1024 * 1024;
const name = { key: 'name', label: $localize`:@@catalog.name:Name` } as const;
const icao = { key: 'icaoCode', label: $localize`:@@catalog.code:ICAO code` } as const;
const airline = {
  key: 'airlineId',
  label: $localize`:@@catalog.airline:Airline`,
  source: 'airlines',
} as const;
const types = {
  key: 'aircraftTypeIds',
  label: $localize`:@@catalog.types:Aircraft types`,
  source: 'aircraftTypes',
  multiple: true,
} as const;

@Component({
  selector: 'app-edit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatExpansionModule, MatIconModule, MatTableModule],
  templateUrl: './edit.html',
  styleUrl: './edit.scss',
})
export class Edit {
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly airlines = inject(AirlineService);
  private readonly airports = inject(AirportService);
  private readonly aircraftTypes = inject(AircraftTypeService);
  private readonly networks = inject(NetworkService);
  private readonly airframes = inject(AirframeService);
  private readonly routes = inject(RouteService);

  protected readonly sections = [
    section(this.airlines, resources.airlines, $localize`:@@catalog.airlines:Airlines`, [
      {
        ...icao,
        pattern: /^[A-Za-z]{3}$/,
        hint: $localize`:@@catalog.three:Enter three letters, e.g. AFR.`,
      },
      name,
      {
        key: 'baseAirportIds',
        label: $localize`:@@catalog.bases:Bases`,
        source: 'airports',
        multiple: true,
      },
    ]),
    section(this.airports, resources.airports, $localize`:@@catalog.airports:Airports`, [
      {
        ...icao,
        pattern: /^[A-Za-z]{4}$/,
        hint: $localize`:@@catalog.four:Enter four letters, e.g. LFMN.`,
      },
      name,
      { key: 'country', label: $localize`:@@catalog.country:Country`, optional: true },
    ]),
    section(this.aircraftTypes, resources.aircraftTypes, types.label, [
      {
        ...icao,
        pattern: /^[A-Za-z0-9]{2,4}$/,
        hint: $localize`:@@catalog.typeCode:Enter 2 to 4 letters or digits, e.g. A320.`,
      },
      name,
    ]),
    section(this.networks, resources.networks, $localize`:@@catalog.networks:Networks`, [
      airline,
      name,
      types,
    ]),
    section(this.airframes, resources.airframes, $localize`:@@catalog.airframes:Airframes`, [
      { key: 'registration', label: $localize`:@@catalog.registration:Registration` },
      airline,
      {
        key: 'aircraftTypeId',
        label: $localize`:@@catalog.type:Aircraft type`,
        source: 'aircraftTypes',
      },
      {
        key: 'simBriefAirframeId',
        label: $localize`:@@catalog.simbrief:SimBrief airframe ID`,
        optional: true,
      },
    ]),
    section(this.routes, resources.routes, $localize`:@@catalog.routes:Routes`, [
      { key: 'networkId', label: $localize`:@@catalog.network:Network`, source: 'networks' },
      { key: 'flightNumber', label: $localize`:@@catalog.flight:Flight number` },
      {
        key: 'departureAirportId',
        label: $localize`:@@catalog.departure:Departure`,
        source: 'airports',
      },
      { key: 'arrivalAirportId', label: $localize`:@@catalog.arrival:Arrival`, source: 'airports' },
      {
        ...types,
        optional: true,
        hint: $localize`:@@catalog.inherit:Leave empty to use all network types.`,
      },
      {
        key: 'routePairId',
        column: $localize`:@@catalog.return:Return flight`,
        optional: true,
        label: $localize`:@@catalog.pair:Return pair ID`,
        pattern: /^(?!import$|export$)[a-z0-9_-]{1,128}$/i,
        hint: $localize`:@@catalog.pairHint:Use the same ID for both directions. Letters, digits, hyphens and underscores only.`,
      },
    ]),
  ];

  protected readonly lists = signal<Lists>({
    airlines: [],
    airports: [],
    aircraftTypes: [],
    networks: [],
    airframes: [],
    routes: [],
  });

  protected readonly loading = signal(true);
  protected readonly error = signal('');

  constructor() {
    this.reload();
  }

  protected reload(groups: Section[] = this.sections, afterLoad?: () => void): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin(groups.map((group) => group.list()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (results) => {
          const lists = { ...this.lists() };
          groups.forEach((group, index) => {
            lists[group.key] = results[index] ?? [];
          });
          this.lists.set(lists);
          this.loading.set(false);
          afterLoad?.();
        },
        error: (error: unknown) => this.error.set(failure(error)),
      });
  }

  protected cell(row: Row, field: Field): string {
    const value = row[field.key];
    if (!value)
      return field.optional && field.multiple ? $localize`:@@catalog.all:All network types` : '—';
    if (field.key === 'routePairId') {
      const other = this.lists().routes.find(
        (route) => route.id !== row.id && route.routePairId === value,
      );
      return String(other?.flightNumber ?? '—');
    }
    if (!field.source) return String(value);
    const options = this.lists()[field.source];
    return (
      (Array.isArray(value) ? value : [value])
        .map((id) => {
          const match = options.find((item) => item.id === id);
          return match ? String(match.icaoCode ?? label(match, this.lists())) : id;
        })
        .join(', ') || '—'
    );
  }

  protected actionLabel(action: 'edit' | 'delete', row: Row): string {
    const identity = label(row, this.lists());
    return action === 'edit'
      ? $localize`:@@catalog.editRow:Edit ${identity}:name:`
      : $localize`:@@catalog.deleteRow:Delete ${identity}:name:`;
  }

  protected missing(group: Section): string {
    const source = group.fields.find(
      (field) => field.source && !field.multiple && !this.lists()[field.source].length,
    )?.source;
    return this.sections.find((item) => item.key === source)?.title ?? '';
  }

  protected open(group: Section, operation: Operation): void {
    const data: DialogData = { group, ...operation, lists: this.lists() };
    this.dialog
      .open<CatalogDialog, DialogData, DialogResult>(CatalogDialog, {
        data,
        width: '480px',
        closeOnNavigation: true,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result) return;
        this.reload([group], () => {
          if (result.reverse) this.open(group, { action: 'create', row: result.reverse });
        });
      });
  }

  protected download(group: Section): void {
    group
      .exportJson()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (documentValue) => {
          const link = document.createElement('a');
          const options = { type: 'application/json' };
          const readable = new Blob([JSON.stringify(documentValue, null, 2)], options);
          // Keep the downloaded file within the server's import limit.
          link.href = URL.createObjectURL(
            readable.size <= maxImportSize
              ? readable
              : new Blob([JSON.stringify(documentValue)], options),
          );
          link.download = `${group.key}.json`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        },
        error: (error: unknown) => this.error.set(failure(error)),
      });
  }

  protected upload(group: Section, input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const invalid = () =>
      this.error.set(
        $localize`:@@catalog.badFile:Select a valid JSON export for this section (5 MiB maximum).`,
      );
    if (file.size > maxImportSize) {
      invalid();
      return;
    }
    const reader = new FileReader();
    reader.onerror = invalid;
    reader.onload = () => {
      if (this.destroyRef.destroyed) return;
      try {
        this.open(group, {
          action: 'import',
          document: parseImport(group.key, String(reader.result)),
        });
      } catch {
        invalid();
      }
    };
    reader.readAsText(file);
  }
}
