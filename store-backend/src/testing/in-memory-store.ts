import type { Customer } from '../domain/entities/customer.js';
import type { Delivery } from '../domain/entities/delivery.js';
import type { Product } from '../domain/entities/product.js';
import type { Transaction } from '../domain/entities/transaction.js';
import type { DomainError } from '../domain/errors/domain-error.js';
import { err, ok } from '../domain/result/result.js';
import type { Result } from '../domain/result/result.types.js';
import type {
  InMemoryStore,
  PlannedFailure,
  StoreOperation,
  StoreSeed,
} from './in-memory-store.types.js';

// A write needs a missing record, or would overwrite one. Both stores answer busy.
const REJECTED_WRITE = Symbol('rejected write');

const byId = <T extends { readonly id: string }>(
  records: readonly T[] = [],
): Map<string, T> => new Map(records.map((record) => [record.id, record]));

export const createInMemoryStore = (seed: StoreSeed = {}): InMemoryStore => {
  const products = byId<Product>(seed.products);
  const customers = byId<Customer>(seed.customers);
  const transactions = byId<Transaction>(seed.transactions);
  const deliveries = byId<Delivery>([]);
  const calls: StoreOperation[] = [];
  const failures: PlannedFailure[] = [];

  const run = async <T>(
    operation: StoreOperation,
    apply: () => T | typeof REJECTED_WRITE,
  ): Promise<Result<T, DomainError>> => {
    calls.push(operation);
    const applied = (): Result<T, DomainError> => {
      const value = apply();
      return value === REJECTED_WRITE
        ? err({ code: 'SERVICE_BUSY' })
        : ok(value as T);
    };
    const index = failures.findIndex((item) => item.operation === operation);
    const failure = failures[index];
    if (!failure) return applied();
    if (failure.after > 0) {
      failures[index] = { ...failure, after: failure.after - 1 };
      return applied();
    }

    failures.splice(index, 1);
    if (failure.applyFirst) apply();
    return err({ code: 'SERVICE_BUSY' });
  };

  const update = (
    id: string,
    accepts: (stored: Transaction) => boolean,
    changes: Partial<Transaction>,
  ): boolean => {
    const stored = transactions.get(id);
    if (!stored || !accepts(stored)) return false;

    transactions.set(id, { ...stored, ...changes });
    return true;
  };

  const restock = (productId: string, units: number): void => {
    const product = products.get(productId);
    if (product) {
      products.set(productId, { ...product, stock: product.stock + units });
    }
  };

  const expireCustomer = (customerId: string, expiresAt?: number): void => {
    const customer = customers.get(customerId);
    if (customer) customers.set(customerId, { ...customer, expiresAt });
  };

  const isProcessing = (stored: Transaction): boolean =>
    stored.status === 'PROCESSING';

  return {
    data: { products, customers, transactions, deliveries },
    calls,
    fail: (operation, options) => {
      failures.push({
        operation,
        applyFirst: options?.applyFirst ?? false,
        after: options?.after ?? 0,
      });
    },
    products: {
      findAll: () => run('listProducts', () => [...products.values()]),
      findById: (id) => run('findProduct', () => products.get(id)),
    },
    customers: {
      findById: (id) => run('findCustomer', () => customers.get(id)),
    },
    transactions: {
      findById: (id) => run('findTransaction', () => transactions.get(id)),
    },
    deliveries: {
      findById: (id) => run('findDelivery', () => deliveries.get(id)),
    },
    ledger: {
      createPending: ({ transaction, customer }) =>
        run('createPending', () => {
          if (transactions.has(transaction.id)) return 'ALREADY_EXISTS';
          if (customers.has(customer.id)) return REJECTED_WRITE;

          transactions.set(transaction.id, transaction);
          customers.set(customer.id, customer);
          return 'CREATED';
        }),
      reserve: ({
        transactionId,
        productId,
        customerId,
        gatewayReference,
        reservedAt,
      }) =>
        run('reserve', () => {
          if (transactions.get(transactionId)?.status !== 'PENDING') {
            return 'NOT_PENDING';
          }
          if ((products.get(productId)?.stock ?? 0) < 1) return 'OUT_OF_STOCK';
          if (!customers.has(customerId)) return REJECTED_WRITE;

          update(transactionId, () => true, {
            status: 'PROCESSING',
            gatewayReference,
            reservedAt,
            updatedAt: reservedAt,
            expiresAt: undefined,
          });
          expireCustomer(customerId, undefined);
          restock(productId, -1);
          return 'RESERVED';
        }),
      claim: ({ transactionId, submitClaimId, submittedAt }) =>
        run('claim', () =>
          update(
            transactionId,
            (stored) => isProcessing(stored) && !stored.submittedAt,
            { submitClaimId, submittedAt, updatedAt: submittedAt },
          )
            ? 'CLAIMED'
            : 'NOT_CLAIMABLE',
        ),
      attachGatewayTransaction: ({
        transactionId,
        gatewayTransactionId,
        updatedAt,
      }) =>
        run('attachGatewayTransaction', () =>
          update(transactionId, isProcessing, {
            gatewayTransactionId,
            updatedAt,
          })
            ? 'SAVED'
            : 'NOT_PROCESSING',
        ),
      release: ({ transaction, onlyIfUnclaimed, ...changes }) =>
        run('release', () => {
          const accepts = (stored: Transaction): boolean =>
            isProcessing(stored) && !(onlyIfUnclaimed && stored.submittedAt);
          const stored = transactions.get(transaction.id);
          if (!stored || !accepts(stored)) return 'NOT_APPLIED';
          if (
            !customers.has(transaction.customerId) ||
            !products.has(transaction.productId)
          ) {
            return REJECTED_WRITE;
          }
          update(transaction.id, accepts, changes);

          expireCustomer(transaction.customerId, changes.expiresAt);
          restock(transaction.productId, 1);
          return 'RELEASED';
        }),
      approve: ({ transaction, delivery, updatedAt, expiresAt }) =>
        run('approve', () => {
          const stored = transactions.get(transaction.id);
          if (!stored || !isProcessing(stored)) return 'NOT_APPLIED';
          if (
            !customers.has(transaction.customerId) ||
            deliveries.has(delivery.id)
          ) {
            return REJECTED_WRITE;
          }
          update(transaction.id, isProcessing, {
            status: 'APPROVED',
            updatedAt,
            expiresAt,
          });

          expireCustomer(transaction.customerId, expiresAt);
          deliveries.set(delivery.id, delivery);
          return 'APPROVED';
        }),
    },
  };
};
