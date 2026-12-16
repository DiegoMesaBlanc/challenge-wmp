import type { Customer } from '../../src/domain/entities/customer.js';
import type { Delivery } from '../../src/domain/entities/delivery.js';
import type { Product } from '../../src/domain/entities/product.js';
import type { Transaction } from '../../src/domain/entities/transaction.js';
import type { CheckoutLedger } from '../../src/domain/ports/checkout-ledger.js';

export interface LedgerSeed {
  readonly products: readonly Product[];
  readonly customers: readonly Customer[];
  readonly transactions: readonly Transaction[];
}

export interface LedgerSnapshot {
  readonly products: ReadonlyMap<string, Product>;
  readonly customers: ReadonlyMap<string, Customer>;
  readonly transactions: ReadonlyMap<string, Transaction>;
  readonly deliveries: ReadonlyMap<string, Delivery>;
}

export interface LedgerStore {
  readonly ledger: CheckoutLedger;
  readonly snapshot: () => Promise<LedgerSnapshot>;
}

export interface LedgerHarness {
  readonly seed: (seed: LedgerSeed) => Promise<LedgerStore>;
  readonly close: () => Promise<void>;
}
