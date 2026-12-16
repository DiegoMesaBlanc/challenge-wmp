import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { ReleaseInput } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';

export interface ReleaseReservationDependencies {
  readonly ledger: CheckoutLedger;
  readonly clock: Clock;
}

export type Release = Pick<
  ReleaseInput,
  'transaction' | 'status' | 'statusReason' | 'onlyIfUnclaimed'
>;
