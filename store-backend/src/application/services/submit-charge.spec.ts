import { describe, expect, test } from '@jest/globals';
import { submitCharge } from './submit-charge.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { createFakeGateway } from '../../testing/fake-gateway.js';
import { createFakeClock } from '../../testing/fake-clock.js';
import { aReservedTransaction, aCharge } from '../../testing/fixtures.js';
import type { SubmitChargeDependencies } from './submit-charge.types.js';
import type { ChargeSubmission } from './submit-charge.types.js';

describe('submitCharge', () => {
  test('sends correct request to gateway.createCharge', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const gateway = createFakeGateway();
    const clock = createFakeClock();
    const deps: SubmitChargeDependencies = {
      gateway: gateway.gateway,
      ledger: store.ledger,
      clock,
      applyCharge: async () => ({ ok: true, value: undefined }),
    };
    const submission: ChargeSubmission = {
      transaction: aReservedTransaction({ id: 'tx-1' }),
      reference: 'tx-1_ref',
      customerEmail: 'test@example.com',
      card: {
        cardToken: 'tok',
        acceptanceToken: 'acc',
        personalDataToken: 'per',
        installments: 1,
      },
      timeLimitMs: 2000,
    };
    gateway.respond({
      kind: 'ACCEPTED',
      charge: aCharge({ reference: 'tx-1_ref' }),
    });
    await submitCharge(deps, submission);
    expect(gateway.requests.length).toBe(1);
    const req = gateway.requests[0];
    expect(req.reference).toBe('tx-1_ref');
    expect(req.amountInCents).toBe(submission.transaction.amounts.totalInCents);
    expect(req.currency).toBe(submission.transaction.amounts.currency);
    expect(req.customerEmail).toBe(submission.customerEmail);
    expect(req.cardToken).toBe(submission.card.cardToken);
    expect(req.timeLimitMs).toBe(2000);
  });

  test('calls applyCharge on ACCEPTED', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const gateway = createFakeGateway();
    const clock = createFakeClock();
    let applyCalled = false;
    const deps: SubmitChargeDependencies = {
      gateway: gateway.gateway,
      ledger: store.ledger,
      clock,
      applyCharge: async () => {
        applyCalled = true;
        return { ok: true, value: undefined };
      },
    };
    const submission: ChargeSubmission = {
      transaction: aReservedTransaction({ id: 'tx-1' }),
      reference: 'tx-1_ref',
      customerEmail: 'test@example.com',
      card: {
        cardToken: 'tok',
        acceptanceToken: 'acc',
        personalDataToken: 'per',
        installments: 1,
      },
      timeLimitMs: 2000,
    };
    gateway.respond({
      kind: 'ACCEPTED',
      charge: aCharge({ reference: 'tx-1_ref' }),
    });
    await submitCharge(deps, submission);
    expect(applyCalled).toBe(true);
  });

  test('calls release on REJECTED_CREDENTIALS', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const gateway = createFakeGateway();
    const clock = createFakeClock();
    const deps: SubmitChargeDependencies = {
      gateway: gateway.gateway,
      ledger: store.ledger,
      clock,
      applyCharge: async () => ({ ok: true, value: undefined }),
    };
    const submission: ChargeSubmission = {
      transaction: aReservedTransaction({ id: 'tx-1' }),
      reference: 'tx-1_ref',
      customerEmail: 'test@example.com',
      card: {
        cardToken: 'tok',
        acceptanceToken: 'acc',
        personalDataToken: 'per',
        installments: 1,
      },
      timeLimitMs: 2000,
    };
    gateway.respond({ kind: 'REJECTED_CREDENTIALS' });
    await submitCharge(deps, submission);
    expect(store.calls).toContain('release');
  });

  test('rejected request with failed lookup releases nothing', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const gateway = createFakeGateway();
    gateway.failLookups();
    const clock = createFakeClock();
    const deps: SubmitChargeDependencies = {
      gateway: gateway.gateway,
      ledger: store.ledger,
      clock,
      applyCharge: async () => ({ ok: true, value: undefined }),
    };
    const submission: ChargeSubmission = {
      transaction: aReservedTransaction({ id: 'tx-1' }),
      reference: 'tx-1_ref',
      customerEmail: 'test@example.com',
      card: {
        cardToken: 'tok',
        acceptanceToken: 'acc',
        personalDataToken: 'per',
        installments: 1,
      },
      timeLimitMs: 2000,
    };
    gateway.respond({ kind: 'REJECTED' });
    await submitCharge(deps, submission);
    expect(store.calls).not.toContain('release');
  });
});
