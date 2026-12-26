import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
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

  readonly greeting = this.resource.asReadonly();

  reload(): void {
    this.resource.reload();
  }
}
