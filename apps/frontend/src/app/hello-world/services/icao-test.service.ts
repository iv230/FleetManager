import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  icaoTestPath,
  icaoTestRequestSchema,
  icaoTestResponseSchema,
  type IcaoTestRequest,
  type IcaoTestResponse,
} from '@fleet-manager/contracts';
import { map, type Observable, switchMap } from 'rxjs';

type IcaoTestState =
  | { status: 'loading' | 'saving' | 'readError' | 'writeError' | 'invalidFile' }
  | { status: 'loaded'; icaoCode: string | null }
  | { status: 'mismatch'; icaoCode: string | null };

@Injectable()
export class IcaoTestService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  private readonly currentState = signal<IcaoTestState>({ status: 'loading' });

  readonly state = this.currentState.asReadonly();

  readonly isBusy = computed(
    () => this.state().status === 'loading' || this.state().status === 'saving',
  );

  constructor() {
    this.read()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ icaoCode }) => this.currentState.set({ status: 'loaded', icaoCode }),
        error: (error: unknown) => this.handleError(error),
      });
  }

  save(request: IcaoTestRequest): void {
    if (this.isBusy()) return;
    const payload = icaoTestRequestSchema.parse(request);
    this.currentState.set({ status: 'saving' });
    this.http
      .put<void>(icaoTestPath, payload, { timeout: 5000 })
      .pipe(
        switchMap(() => {
          this.currentState.set({ status: 'loading' });
          return this.read();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ icaoCode }) =>
          this.currentState.set({
            status: icaoCode === payload.icaoCode ? 'loaded' : 'mismatch',
            icaoCode,
          }),
        error: (error: unknown) => this.handleError(error),
      });
  }

  private read(): Observable<IcaoTestResponse> {
    return this.http
      .get<unknown>(icaoTestPath, { timeout: 5000 })
      .pipe(map((value) => icaoTestResponseSchema.parse(value)));
  }

  private handleError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 409) {
      this.currentState.set({ status: 'invalidFile' });
      return;
    }
    this.currentState.set({
      status: this.state().status === 'saving' ? 'writeError' : 'readError',
    });
  }
}
