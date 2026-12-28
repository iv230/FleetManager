import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import {
  icaoTestPath,
  icaoTestRequestSchema,
  icaoTestResponseSchema,
  type IcaoTestRequest,
  type IcaoTestResponse,
} from '@fleet-manager/contracts';
import { catchError, defer, EMPTY, map, type Observable, switchMap, tap } from 'rxjs';

type IcaoTestState =
  | { status: 'loading' | 'saving' | 'readError' | 'writeError' | 'invalidFile' }
  | { status: 'loaded'; icaoCode: string | null }
  | { status: 'mismatch'; icaoCode: string | null };

@Injectable()
export class IcaoTestService {
  private readonly http = inject(HttpClient);

  private readonly currentState = signal<IcaoTestState>({ status: 'loading' });

  readonly state = this.currentState.asReadonly();

  readonly isBusy = computed(
    () => this.state().status === 'loading' || this.state().status === 'saving',
  );

  load(): Observable<IcaoTestResponse> {
    return this.read().pipe(
      tap(({ icaoCode }) => this.currentState.set({ status: 'loaded', icaoCode })),
      catchError((error: unknown) => this.handleError(error)),
    );
  }

  save(request: IcaoTestRequest): Observable<IcaoTestResponse> {
    return defer(() => {
      this.currentState.set({ status: 'saving' });
      const payload = icaoTestRequestSchema.parse(request);
      return this.http.put<void>(icaoTestPath, payload, { timeout: 5000 });
    }).pipe(
      switchMap(() => {
        this.currentState.set({ status: 'loading' });
        return this.read();
      }),
      tap(({ icaoCode }) =>
        this.currentState.set({
          status: icaoCode === request.icaoCode ? 'loaded' : 'mismatch',
          icaoCode,
        }),
      ),
      catchError((error: unknown) => this.handleError(error)),
    );
  }

  private read(): Observable<IcaoTestResponse> {
    return this.http
      .get<unknown>(icaoTestPath, { timeout: 5000 })
      .pipe(map((value) => icaoTestResponseSchema.parse(value)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse && error.status === 409) {
      this.currentState.set({ status: 'invalidFile' });
      return EMPTY;
    }
    this.currentState.set({
      status: this.state().status === 'saving' ? 'writeError' : 'readError',
    });
    return EMPTY;
  }
}
