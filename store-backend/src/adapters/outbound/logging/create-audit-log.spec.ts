import { HttpStatus } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, jest, test } from '@jest/globals';

import { applyCharge } from '../../../application/services/apply-charge.js';
import { TRANSACTION_STATUS } from '../../../domain/entities/transaction-status-values.js';
import { TRANSITION_REASON } from '../../../domain/ports/transition-reasons.js';
import { createFakeClock } from '../../../testing/fake-clock.js';
import { aCharge, aReservedTransaction } from '../../../testing/fixtures.js';
import { createInMemoryStore } from '../../../testing/in-memory-store.js';
import { RateLimitGuard } from '../../inbound/http/rate-limit.guard.js';
import type { AuditLogger } from './audit-logger.types.js';
import { createAuditLog } from './create-audit-log.js';

const aLogger = () => ({
  log: jest.fn<AuditLogger['log']>(),
  warn: jest.fn<AuditLogger['warn']>(),
  error: jest.fn<AuditLogger['error']>(),
});

const failing = (failure: unknown, errorFails = false) => {
  const logger = aLogger();
  const fail = () => {
    throw failure;
  };
  logger.log.mockImplementation(fail);
  logger.warn.mockImplementation(fail);
  if (errorFails) logger.error.mockImplementation(fail);
  return logger;
};

describe('createAuditLog', () => {
  test('writes a transition as one info entry with exactly its fields', () => {
    const logger = aLogger();

    createAuditLog(logger).transition({
      transactionId: 'tx-1',
      from: TRANSACTION_STATUS.PENDING,
      to: TRANSACTION_STATUS.PROCESSING,
      reason: TRANSITION_REASON.STOCK_RESERVED,
      // Fields the port does not declare must never reach the log.
      email: 'ana@example.com',
    } as Parameters<ReturnType<typeof createAuditLog>['transition']>[0]);

    expect(logger.log.mock.calls).toEqual([
      [
        {
          event: 'transition',
          transactionId: 'tx-1',
          from: 'PENDING',
          to: 'PROCESSING',
          reason: 'STOCK_RESERVED',
        },
      ],
    ]);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  test('writes a creation with no earlier status', () => {
    const logger = aLogger();

    createAuditLog(logger).transition({
      transactionId: 'tx-1',
      from: null,
      to: TRANSACTION_STATUS.PENDING,
      reason: TRANSITION_REASON.CREATED,
    });

    expect(logger.log.mock.calls[0]?.[0]).toMatchObject({ from: null });
  });

  test('writes a payment mismatch and a rate limit refusal as warnings', () => {
    const logger = aLogger();
    const auditLog = createAuditLog(logger);

    auditLog.paymentMismatch({ transactionId: 'tx-1', chargeId: 'ch-1' });
    auditLog.rateLimited({ route: 'TransactionsController.pay' });

    expect(logger.warn.mock.calls).toEqual([
      [{ event: 'payment_mismatch', transactionId: 'tx-1', chargeId: 'ch-1' }],
      [{ event: 'rate_limited', route: 'TransactionsController.pay' }],
    ]);
  });

  test.each(['transition', 'paymentMismatch', 'rateLimited'] as const)(
    'swallows a logger failure in %s and reports only the error name',
    (method) => {
      const logger = failing(new TypeError('secret detail ana@example.com'));
      const auditLog = createAuditLog(logger);
      const call = {
        transition: () =>
          auditLog.transition({
            transactionId: 'tx-1',
            from: null,
            to: TRANSACTION_STATUS.PENDING,
            reason: TRANSITION_REASON.CREATED,
          }),
        paymentMismatch: () =>
          auditLog.paymentMismatch({ transactionId: 'tx-1', chargeId: 'c' }),
        rateLimited: () => auditLog.rateLimited({ route: 'A.b' }),
      }[method];

      expect(call).not.toThrow();
      expect(logger.error.mock.calls).toEqual([
        [{ event: 'audit_failed', failure: 'TypeError' }],
      ]);
    },
  );

  test.each([null, 'text', { name: 'NotAnError' }])(
    'names a thrown value that is not an Error as UnknownError (%p)',
    (failure) => {
      const logger = failing(failure);

      createAuditLog(logger).rateLimited({ route: 'A.b' });

      expect(logger.error.mock.calls).toEqual([
        [{ event: 'audit_failed', failure: 'UnknownError' }],
      ]);
    },
  );

  test('stays silent when the logger cannot even report its failure', () => {
    const logger = failing(new Error('down'), true);

    expect(() =>
      createAuditLog(logger).transition({
        transactionId: 'tx-1',
        from: null,
        to: TRANSACTION_STATUS.PENDING,
        reason: TRANSITION_REASON.CREATED,
      }),
    ).not.toThrow();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});

describe('a failing audit log inside its consumers', () => {
  test('the rate limit guard still answers 429', () => {
    const reflector = {
      getAllAndOverride: () => ({ ttl: 60_000, limit: 1 }),
    } as unknown as Reflector;
    const guard = new RateLimitGuard(
      reflector,
      createAuditLog(failing(new Error('down'), true)),
    );
    const context = {
      getHandler: () => ({ pay: () => undefined }).pay,
      getClass: () => class OneController {},
      switchToHttp: () => ({
        getRequest: () => ({ ip: '10.0.0.1' }),
        getResponse: () => ({ setHeader: () => undefined }),
      }),
    } as unknown as ExecutionContext;
    guard.canActivate(context);

    expect(() => guard.canActivate(context)).toThrow(
      expect.objectContaining({ status: HttpStatus.TOO_MANY_REQUESTS }),
    );
  });

  test('applyCharge still settles a mismatching charge as handled', async () => {
    const transaction = aReservedTransaction();
    const store = createInMemoryStore({ transactions: [transaction] });
    const apply = applyCharge({
      ledger: store.ledger,
      clock: createFakeClock(),
      auditLog: createAuditLog(failing(new Error('down'), true)),
    });

    await expect(
      apply(transaction, aCharge({ reference: 'another-reference' })),
    ).resolves.toEqual({ ok: true, value: undefined });
  });
});
