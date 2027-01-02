import { HttpClient, type HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import {
  catalogIdSchema,
  type Catalog,
  type CatalogFiles,
  type CatalogInput,
} from '@fleet-manager/contracts';
import { defer, map, type Observable } from 'rxjs';

type Item<K extends keyof Catalog> = Catalog[K]['items'][number];

interface Resource<K extends keyof Catalog> {
  path: string;
  item: { parse(value: unknown): Item<K> };
  file: { parse(value: unknown): CatalogFiles[K] };
}

export function expectNoContent(response: HttpResponse<unknown>): void {
  if (response.status !== 204 || response.body !== null) {
    throw new Error('Expected an empty 204 response');
  }
}

export abstract class CatalogService<K extends keyof Catalog> {
  protected readonly http = inject(HttpClient);

  protected abstract readonly resource: Resource<K>;

  list(): Observable<Item<K>[]> {
    return this.http.get<unknown>(this.resource.path).pipe(
      map((items) => {
        if (!Array.isArray(items)) throw new Error('Expected a catalog list');

        return items.map((item) => this.resource.item.parse(item));
      }),
    );
  }

  get(id: string): Observable<Item<K>> {
    return defer(() => this.http.get<unknown>(this.itemPath(id))).pipe(
      map((value) => this.parseItem(value, id)),
    );
  }

  create(input: CatalogInput<Item<K>>): Observable<Item<K>> {
    return this.http
      .post<unknown>(this.resource.path, input)
      .pipe(map((value) => this.resource.item.parse(value)));
  }

  update(id: string, input: CatalogInput<Item<K>>): Observable<Item<K>> {
    return defer(() => this.http.put<unknown>(this.itemPath(id), input)).pipe(
      map((value) => this.parseItem(value, id)),
    );
  }

  delete(id: string): Observable<void> {
    return defer(() => this.http.delete(this.itemPath(id), { observe: 'response' })).pipe(
      map(expectNoContent),
    );
  }

  exportJson(): Observable<CatalogFiles[K]> {
    return this.http
      .get<unknown>(`${this.resource.path}/export`)
      .pipe(map((value) => this.resource.file.parse(value)));
  }

  importJson(value: unknown): Observable<void> {
    return defer(() => {
      const document = this.resource.file.parse(value);
      return this.http.put(`${this.resource.path}/import`, document, { observe: 'response' });
    }).pipe(map(expectNoContent));
  }

  private itemPath(id: string): string {
    return `${this.resource.path}/${catalogIdSchema.parse(id)}`;
  }

  private parseItem(value: unknown, id: string): Item<K> {
    const item = this.resource.item.parse(value);
    if (item.id !== id) throw new Error('Unexpected catalog identifier');

    return item;
  }
}
