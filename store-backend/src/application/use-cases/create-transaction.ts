import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Customer } from '../../domain/entities/customer.js';
import type { Product } from '../../domain/entities/product.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import type { CreatePendingInput } from '../../domain/ports/checkout-ledger.js';
import { andThen, err, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { computeAmounts } from '../../domain/rules/compute-amounts.js';
import { pendingExpiry } from '../../domain/rules/expiry.js';
import { requireFound } from '../services/require-found.js';
import type {
  CreateTransactionCommand,
  CreateTransactionDependencies,
} from './create-transaction.types.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';
import { CREATE_RESULT } from '../../domain/ports/ledger-results.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';

const isSameRequest = (
  command: CreateTransactionCommand,
  transaction: Transaction,
  customer: Customer,
): boolean => {
  const { delivery } = command;
  const stored = transaction.deliveryAddress;

  return (
    transaction.productId === command.productId &&
    customer.fullName === command.customer.fullName &&
    customer.email === command.customer.email &&
    customer.phone === command.customer.phone &&
    stored.address === delivery.address &&
    stored.city === delivery.city &&
    stored.region === delivery.region
  );
};

const replay = async (
  { customers }: CreateTransactionDependencies,
  command: CreateTransactionCommand,
  existing: Transaction,
): Promise<Result<Transaction, DomainError>> =>
  andThen(customers.findById(existing.customerId), (customer) =>
    customer && isSameRequest(command, existing, customer)
      ? ok(existing)
      : err({ code: DOMAIN_ERROR.IDEMPOTENCY_CONFLICT }),
  );

const build = (
  { clock, ids, fees }: CreateTransactionDependencies,
  command: CreateTransactionCommand,
  product: Product,
): CreatePendingInput => {
  const now = clock.now();
  const createdAt = now.toISOString();
  const expiresAt = pendingExpiry(now);
  const customerId = ids.generate();

  return {
    customer: { ...command.customer, id: customerId, createdAt, expiresAt },
    transaction: {
      id: command.transactionId,
      status: TRANSACTION_STATUS.PENDING,
      productId: product.id,
      quantity: 1,
      amounts: computeAmounts(product.priceInCents, 1, fees),
      customerId,
      deliveryAddress: command.delivery,
      createdAt,
      updatedAt: createdAt,
      expiresAt,
    },
  };
};

const replayConcurrent = async (
  dependencies: CreateTransactionDependencies,
  command: CreateTransactionCommand,
): Promise<Result<Transaction, DomainError>> =>
  andThen(
    dependencies.transactions.findById(command.transactionId),
    (existing) =>
      existing
        ? replay(dependencies, command, existing)
        : err({ code: DOMAIN_ERROR.SERVICE_BUSY }),
  );

const createNew = async (
  dependencies: CreateTransactionDependencies,
  command: CreateTransactionCommand,
): Promise<Result<Transaction, DomainError>> => {
  const product = requireFound(
    await dependencies.products.findById(command.productId),
    DOMAIN_ERROR.PRODUCT_NOT_FOUND,
  );
  if (!product.ok) return err(product.error);
  if (product.value.stock < 1) return err({ code: DOMAIN_ERROR.OUT_OF_STOCK });

  const records = build(dependencies, command, product.value);

  return andThen(dependencies.ledger.createPending(records), (written) =>
    written === CREATE_RESULT.CREATED
      ? ok(records.transaction)
      : replayConcurrent(dependencies, command),
  );
};

export const createTransaction =
  (dependencies: CreateTransactionDependencies) =>
  async (
    command: CreateTransactionCommand,
  ): Promise<Result<Transaction, DomainError>> =>
    andThen(
      dependencies.transactions.findById(command.transactionId),
      (existing) =>
        existing
          ? replay(dependencies, command, existing)
          : createNew(dependencies, command),
    );
