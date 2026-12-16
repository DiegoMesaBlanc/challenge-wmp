import type { PersistenceContext } from '../../src/adapters/outbound/persistence/persistence.types.js';

export interface LocalTables {
  readonly failures: readonly unknown[];
  readonly create: () => Promise<PersistenceContext>;
  readonly close: () => Promise<void>;
}
