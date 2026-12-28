import {
  icaoTestDocumentSchema,
  type IcaoTestRequest,
  type IcaoTestDocument,
} from '@fleet-manager/contracts';
import { JsonStore } from './json-store.ts';

export class IcaoTestStore {
  private readonly store: JsonStore<IcaoTestDocument>;

  constructor(directory: string) {
    this.store = new JsonStore(directory, 'demo-icao.json', icaoTestDocumentSchema.parse);
  }

  async read(): Promise<string | null> {
    return (await this.store.read())?.icaoCode ?? null;
  }

  save(request: IcaoTestRequest): Promise<void> {
    return this.store.save({ schemaVersion: 1, icaoCode: request.icaoCode });
  }
}
