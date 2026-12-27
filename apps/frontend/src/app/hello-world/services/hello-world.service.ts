import { httpResource } from '@angular/common/http';
import { computed, Injectable } from '@angular/core';
import { helloPath, helloResponseSchema, type HelloResponse } from '@fleet-manager/contracts';

@Injectable()
export class HelloWorldService {
  readonly endpoint = helloPath;

  private readonly resource = httpResource<HelloResponse>(
    () => ({ url: this.endpoint, timeout: 5000 }),
    {
      parse: (value) => helloResponseSchema.parse(value),
    },
  );

  readonly isLoading = this.resource.isLoading;
  readonly hasError = computed(() => this.resource.error() !== undefined);

  readonly message = computed(() =>
    this.resource.hasValue() ? this.resource.value().message : undefined,
  );

  reload(): void {
    this.resource.reload();
  }
}
