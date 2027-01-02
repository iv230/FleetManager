import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  catalogFileSchema,
  catalogPath,
  restoreSchema,
  snapshotListSchema,
  type CatalogFile,
} from '@fleet-manager/contracts';
import { defer, map, type Observable } from 'rxjs';
import { expectNoContent } from './catalog.service';

@Injectable({ providedIn: 'root' })
export class CatalogTransferService {
  private readonly http = inject(HttpClient);

  exportJson(): Observable<CatalogFile> {
    return this.http
      .get<unknown>(`${catalogPath}/export`)
      .pipe(map((value) => catalogFileSchema.parse(value)));
  }

  importJson(file: CatalogFile): Observable<void> {
    return defer(() =>
      this.http.put(`${catalogPath}/import`, catalogFileSchema.parse(file), {
        observe: 'response',
      }),
    ).pipe(map(expectNoContent));
  }

  snapshots(): Observable<string[]> {
    return this.http
      .get<unknown>(`${catalogPath}/snapshots`)
      .pipe(map((value) => snapshotListSchema.parse(value)));
  }

  restore(id: string): Observable<void> {
    return defer(() =>
      this.http.post(`${catalogPath}/restore`, restoreSchema.parse({ id }), {
        observe: 'response',
      }),
    ).pipe(map(expectNoContent));
  }
}
