import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { CatalogError } from '../../../catalog/components/catalog-error/catalog-error';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CatalogTable } from '../../../catalog/components/catalog-table/catalog-table';
import { CatalogTransferService } from '../../../catalog/services/catalog-transfer.service';
import {
  TransferDialog,
  type TransferData,
} from '../../../catalog/components/transfer-dialog/transfer-dialog';
import {
  catalogFileSchema,
  catalogLimit,
  catalogResources as resources,
} from '@fleet-manager/contracts';
import { forkJoin, type Observable } from 'rxjs';
import {
  failure,
  type CatalogFailure,
  parseImport,
  section,
  type Lists,
  type Section,
} from '../../../catalog/catalog';
import {
  CatalogDialog,
  type DialogData,
  type Operation,
} from '../../../catalog/components/catalog-dialog/catalog-dialog';
import {
  ImportDialog,
  type ImportData,
} from '../../../catalog/components/import-dialog/import-dialog';
import { AircraftTypeService } from '../../../catalog/services/aircraft-type.service';
import { AirframeService } from '../../../catalog/services/airframe.service';
import { AirlineService } from '../../../catalog/services/airline.service';
import { NetworkService } from '../../../catalog/services/network.service';
import { RouteService } from '../../../catalog/services/route.service';

const panelsKey = 'fleet-manager.edit.panels';

function restoredPanels(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(panelsKey) ?? 'null');

    if (Array.isArray(stored) && stored.every((key) => typeof key === 'string')) return stored;
  } catch {
    // Storage may be disabled in the webview.
  }

  return ['airlines'];
}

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
  imports: [
    CatalogError,
    MatButtonModule,
    MatExpansionModule,
    MatIconModule,
    CatalogTable,
    MatTooltipModule,
  ],
  templateUrl: './edit.html',
  styleUrl: './edit.scss',
})
export class Edit {
  private readonly transfers = inject(CatalogTransferService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly airlines = inject(AirlineService);
  private readonly aircraftTypes = inject(AircraftTypeService);
  private readonly networks = inject(NetworkService);
  private readonly airframes = inject(AirframeService);
  private readonly routes = inject(RouteService);

  protected readonly expanded = signal(restoredPanels());
  protected readonly importLabel = $localize`:@@catalog.import:Import JSON`;
  protected readonly exportLabel = $localize`:@@catalog.export:Export JSON`;

  protected readonly sections = [
    section(this.airlines, resources.airlines, $localize`:@@catalog.airlines:Airlines`, [
      {
        ...icao,
        icao: 'airline',
        pattern: /^[A-Z]{3}$/,
        hint: $localize`:@@catalog.three:Enter three letters, e.g. AFR.`,
      },
      name,
      {
        key: 'baseIcaos',
        label: $localize`:@@catalog.bases:Bases`,
        icao: 'bases',
        hint: $localize`:@@catalog.baseHint:Unique ICAO codes separated by commas, e.g. LFMN, LFPG.`,
      },
    ]),
    section(this.aircraftTypes, resources.aircraftTypes, types.label, [
      {
        ...icao,
        icao: 'aircraft',
        pattern: /^[A-Z0-9]{2,4}$/,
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
        key: 'departureIcao',
        label: $localize`:@@catalog.departure:Departure`,
        icao: 'airport',
        pattern: /^[A-Z]{4}$/,
        hint: $localize`:@@catalog.four:Enter four letters, e.g. LFMN.`,
      },
      {
        key: 'arrivalIcao',
        label: $localize`:@@catalog.arrival:Arrival`,
        icao: 'airport',
        pattern: /^[A-Z]{4}$/,
        hint: $localize`:@@catalog.four:Enter four letters, e.g. LFMN.`,
      },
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
    aircraftTypes: [],
    networks: [],
    airframes: [],
    routes: [],
  });

  protected readonly loading = signal(true);
  protected readonly error = signal<CatalogFailure | null>(null);

  constructor() {
    this.reload();
  }

  protected remember(key: string, open: boolean): void {
    const keys = new Set(this.expanded());

    if (open) keys.add(key);
    else keys.delete(key);

    this.expanded.set([...keys]);

    try {
      localStorage.setItem(panelsKey, JSON.stringify([...keys]));
    } catch {
      // Continue with the in-memory state when storage is disabled.
    }
  }

  protected reload(groups: Section[] = this.sections): void {
    this.loading.set(true);
    this.error.set(null);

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
        },
        error: (error: unknown) => this.error.set(failure(error)),
      });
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
      .open<CatalogDialog, DialogData, boolean>(CatalogDialog, {
        data,
        width: '480px',
        closeOnNavigation: true,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result) this.reload([group]);
      });
  }

  protected restore(): void {
    this.transfers
      .snapshots()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (snapshots) => this.transfer({ snapshots }),
        error: (error: unknown) => this.error.set(failure(error)),
      });
  }

  private transfer(data: TransferData): void {
    this.dialog
      .open<TransferDialog, TransferData, boolean>(TransferDialog, { data, width: '480px' })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((saved) => {
        if (saved) this.reload();
      });
  }

  protected download(group?: Section): void {
    const stream: Observable<unknown> = group ? group.exportJson() : this.transfers.exportJson();
    stream.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (documentValue) => {
        const link = document.createElement('a');
        const options = { type: 'application/json' };
        const readable = new Blob([JSON.stringify(documentValue, null, 2)], options);

        // Keep the downloaded file within the server's import limit.
        link.href = URL.createObjectURL(
          readable.size <= (group ? maxImportSize : catalogLimit)
            ? readable
            : new Blob([JSON.stringify(documentValue)], options),
        );

        link.download = `${group?.key ?? 'catalog'}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      },
      error: (error: unknown) => this.error.set(failure(error)),
    });
  }

  protected upload(group: Section | null, input: HTMLInputElement): void {
    const file = input.files?.[0];

    input.value = '';

    if (!file) return;

    this.error.set(null);
    const invalid = (error?: unknown) =>
      this.error.set(
        failure(
          error,
          group
            ? $localize`:@@catalog.badFile:Select a valid JSON export for this section (5 MiB maximum).`
            : $localize`:@@catalog.badCatalog:Select a complete catalog JSON export (26 MiB maximum).`,
        ),
      );

    if (file.size > (group ? maxImportSize : catalogLimit)) {
      invalid();
      return;
    }

    const reader = new FileReader();
    reader.onerror = invalid;
    reader.onload = () => {
      if (this.destroyRef.destroyed) return;

      try {
        if (!group) {
          this.transfer({ file: catalogFileSchema.parse(JSON.parse(String(reader.result))) });
          return;
        }
        const document = parseImport(group.key, String(reader.result));

        this.dialog
          .open<ImportDialog, ImportData, boolean>(ImportDialog, {
            data: { group, document },
            width: '480px',
          })
          .afterClosed()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((saved) => {
            if (saved) this.reload([group]);
          });
      } catch (error) {
        invalid(error);
      }
    };

    reader.readAsText(file);
  }
}
