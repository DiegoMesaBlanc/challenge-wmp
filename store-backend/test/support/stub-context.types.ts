import type {
  PersistenceContext,
  PersistenceFailure,
} from '../../src/adapters/outbound/persistence/persistence.types.js';
import type { StubDynamo } from './stub-dynamo.types.js';

export interface StubContext {
  readonly stub: StubDynamo;
  readonly context: PersistenceContext;
  readonly failures: readonly PersistenceFailure[];
  readonly close: () => Promise<void>;
}
