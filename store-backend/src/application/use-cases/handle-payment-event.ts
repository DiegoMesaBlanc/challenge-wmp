import type { DomainError } from '../../domain/errors/domain-error.js';
import { andThen, map, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { transactionIdFromReference } from '../../domain/rules/gateway-reference.js';
import type { HandlePaymentEventDependencies } from './handle-payment-event.types.js';

export const handlePaymentEvent =
  ({ verifier, transactions, reconcile }: HandlePaymentEventDependencies) =>
  async (payload: unknown): Promise<Result<undefined, DomainError>> =>
    andThen(verifier.verify(payload), ({ reference }) => {
      const transactionId = transactionIdFromReference(reference);
      // A reference with no id in front names no transaction.
      if (!transactionId) return ok(undefined);

      return andThen(
        transactions.findById(transactionId),
        async (transaction) => {
          // An unknown or outdated reference leaves nothing to apply.
          if (transaction?.gatewayReference !== reference) return ok(undefined);

          return map(await reconcile(transaction), () => undefined);
        },
      );
    });
