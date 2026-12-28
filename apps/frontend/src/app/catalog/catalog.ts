import { HttpErrorResponse } from '@angular/common/http';
import { type Catalog, catalogResources } from '@fleet-manager/contracts';
import { defer, type Observable } from 'rxjs';
import type { IcaoKind } from '../core/directives/icao-code.directive';
import type { CatalogService } from './services/catalog.service';

export type Key = keyof Catalog;
export type Values = Record<string, string | string[] | undefined>;
export type Row = Values & { id: string };
export type Lists = Record<Key, Row[]>;

export interface Field {
  key: string;
  label: string;
  column?: string;
  source?: Key;
  multiple?: boolean;
  optional?: boolean;
  pattern?: RegExp;
  hint?: string;
  icao?: IcaoKind;
}

export interface Section {
  key: Key;
  title: string;
  fields: Field[];
  columns: string[];
  list(): Observable<Row[]>;
  save(values: Values, id?: string): Observable<Row>;
  remove(id: string): Observable<void>;
  exportJson(): Observable<Catalog[Key]>;
  importJson(value: unknown): Observable<void>;
}

export function section<K extends Key>(
  service: CatalogService<K>,
  resource: { entity: K; item: { parse(value: unknown): Catalog[K]['items'][number] } },
  title: string,
  fields: (Field & { key: keyof Catalog[K]['items'][number] & string })[],
): Section {
  return {
    key: resource.entity,
    title,
    fields,
    columns: [...fields.map((field) => field.key), 'actions'],
    list: () => service.list(),
    save: (values, id) =>
      defer(() => {
        const { id: itemId, ...input } = resource.item.parse({ ...values, id: id ?? 'draft' });
        return id ? service.update(itemId, input) : service.create(input);
      }),
    remove: (id) => service.delete(id),
    exportJson: () => service.exportJson(),
    importJson: (value) => service.importJson(value),
  };
}

export function label(row: Row, lists: Lists): string {
  if (row.icaoCode) return `${row.icaoCode} · ${row.name}`;
  if (row.registration) return String(row.registration);
  if (row.networkId) {
    const network = lists.networks.find((item) => item.id === row.networkId);
    return `${network ? label(network, lists) : row.networkId} · ${row.flightNumber}`;
  }
  const company = lists.airlines.find((item) => item.id === row.airlineId);
  return `${company?.icaoCode ?? row.airlineId} · ${row.name}`;
}

export function failure(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 409) {
    return $localize`:@@catalog.conflict:Conflict. Check for duplicates, linked records or a locked catalog.`;
  }
  return $localize`:@@catalog.failure:Could not complete the operation. Check the catalog and try again.`;
}

export function parseImport(key: Key, content: string): Catalog[Key] {
  return catalogResources[key].document.parse(JSON.parse(content));
}
