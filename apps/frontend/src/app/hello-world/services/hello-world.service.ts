import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { helloPath, helloResponseSchema, type HelloResponse } from '@fleet-manager/contracts';
import { catchError, defer, EMPTY, finalize, map, type Observable, tap } from 'rxjs';

@Injectable()
export class HelloWorldService {
  private readonly http = inject(HttpClient);

  private readonly loading = signal(false);
  private readonly failed = signal(false);
  private readonly greeting = signal<string | undefined>(undefined);

  readonly endpoint = helloPath;
  readonly isLoading = this.loading.asReadonly();
  readonly hasError = this.failed.asReadonly();
  readonly message = this.greeting.asReadonly();

  load(): Observable<HelloResponse> {
    return defer(() => {
      this.loading.set(true);
      this.failed.set(false);
      this.greeting.set(undefined);
      return this.http.get<unknown>(this.endpoint, { timeout: 5000 });
    }).pipe(
      map((value) => helloResponseSchema.parse(value)),
      tap(({ message }) => this.greeting.set(message)),
      catchError(() => {
        this.failed.set(true);
        return EMPTY;
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}
