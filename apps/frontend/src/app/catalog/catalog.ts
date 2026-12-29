import { HttpErrorResponse } from '@angular/common/http';
import { type Catalog, type CatalogFiles, catalogResources } from '@fleet-manager/contracts';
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
  exportJson(): Observable<CatalogFiles[Key]>;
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

export interface CatalogFailure {
  message: string;
  detail: string;
}

function details(error: unknown): string {
  const body: unknown = error instanceof HttpErrorResponse ? error.error : error;
  if (body instanceof SyntaxError) return body.message;
  if (!body || typeof body !== 'object') return '';

  const lines: string[] = [];
  if ('error' in body && typeof body.error === 'string') lines.push(body.error);
  if ('issues' in body && Array.isArray(body.issues)) {
    for (const issue of body.issues.slice(0, 5)) {
      if (issue && typeof issue.message === 'string' && Array.isArray(issue.path))
        lines.push([issue.path.join('.'), issue.message].filter(Boolean).join(': '));
    }
    if (body.issues.length > 5) lines.push('…');
  }
  return lines.join('\n');
}

export function failure(error: unknown, fallback?: string): CatalogFailure {
  const message =
    error instanceof HttpErrorResponse && error.status === 409
      ? $localize`:@@catalog.conflict:Conflict. Check for duplicates, linked records or a locked catalog.`
      : (fallback ??
        $localize`:@@catalog.failure:Could not complete the operation. Check the catalog and try again.`);
  return { message, detail: details(error) };
}

export function parseImport(key: Key, content: string): CatalogFiles[Key] {
  return catalogResources[key].file.parse(JSON.parse(content));
}
