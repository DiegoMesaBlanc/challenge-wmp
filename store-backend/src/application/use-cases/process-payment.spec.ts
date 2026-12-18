import { describe, expect, jest, test } from '@jest/globals';

import type { AuditLog } from '../../domain/ports/audit-log.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { CustomerRepository } from '../../domain/ports/customer-repository.js';
import { chargeTimeLimit } from '../../domain/rules/charge-time-limit.js';
import { createFakeClock } from '../../testing/fake-clock.js';
import { createFakeGateway } from '../../testing/fake-gateway.js';
import { createFakeIds } from '../../testing/fake-ids.js';
import {
  aCharge,
  aCustomer,
  aProduct,
  aReservedTransaction,
  aTransaction,
} from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { applyCharge } from '../services/apply-charge.js';
import { auditedCheckoutLedger } from '../services/audited-checkout-ledger.js';
import { processPayment } from './process-payment.js';

const command = {
  transactionId: 'tx-1',
  cardToken: 'tok',
  acceptanceToken: 'acc',
  personalDataToken: 'pd',
  installments: 1,
};

// The first fake id becomes the reference suffix.
const charge = aCharge({ reference: 'tx-1_id-1' });

const setup = () => {
  const store = createInMemoryStore({
    products: [aProduct()],
    customers: [aCustomer()],
    transactions: [aTransaction()],
  });
  const fake = createFakeGateway();
  const clock = createFakeClock();
  const auditLog = {
    paymentMismatch: jest.fn<AuditLog['paymentMismatch']>(),
    transition: jest.fn<AuditLog['transition']>(),
  };
  const ledger = auditedCheckoutLedger(store.ledger, auditLog);
  const dependencies = {
    transactions: store.transactions,
    customers: store.customers,
    ledger,
    gateway: fake.gateway,
    clock,
    ids: createFakeIds(),
    applyCharge: applyCharge({ ledger, clock, auditLog }),
  };

  return {
    store,
    fake,
    clock,
    dependencies,
    pay: processPayment(dependencies),
    stock: () => store.data.products.get('product-1')?.stock,
    trail: () => auditLog.transition.mock.calls.map(([entry]) => entry),
    releases: () => store.calls.filter((call) => call === 'release').length,
  };
};

const busy = { ok: false, error: { code: 'SERVICE_BUSY' } };

describe('processPayment', () => {
  test('leaves the trail of an approved purchase, in order and with no personal data', async () => {
    const { fake, pay, trail } = setup();
    fake.respond({ kind: 'ACCEPTED', charge });

    await pay(command);

    expect(trail()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PENDING',
        to: 'PROCESSING',
        reason: 'STOCK_RESERVED',
      },
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'PROCESSING',
        reason: 'SUBMISSION_CLAIMED',
      },
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'APPROVED',
        reason: 'APPROVED',
      },
    ]);
    for (const entry of trail()) {
      expect(Object.keys(entry).sort()).toEqual([
        'from',
        'reason',
        'to',
        'transactionId',
      ]);
    }
  });

  test('leaves the trail of a declined purchase, ending in the release', async () => {
    const { fake, pay, trail } = setup();
    fake.respond({
      kind: 'ACCEPTED',
      charge: { ...charge, status: 'DECLINED' },
    });

    await pay(command);

    expect(trail().map(({ to, reason }) => `${to}:${reason}`)).toEqual([
      'PROCESSING:STOCK_RESERVED',
      'PROCESSING:SUBMISSION_CLAIMED',
      'DECLINED:DECLINED',
    ]);
  });

  test('settles an approved charge, keeps the unit and assigns the delivery', async () => {
    const { store, fake, pay, stock } = setup();
    fake.respond({ kind: 'ACCEPTED', charge });

    await expect(pay(command)).resolves.toMatchObject({
      ok: true,
      value: { status: 'APPROVED' },
    });
    expect(stock()).toBe(9);
    expect(store.data.deliveries.get('tx-1')).toMatchObject({
      customerId: 'customer-1',
      status: 'ASSIGNED',
    });
    expect(fake.requests).toEqual([
      expect.objectContaining({
        reference: 'tx-1_id-1',
        amountInCents: 10_290_000,
        currency: 'COP',
        customerEmail: 'ada@example.com',
        cardToken: 'tok',
      }),
    ]);
  });

  test('returns the unit when the charge is declined', async () => {
    const { store, fake, pay, stock } = setup();
    fake.respond({
      kind: 'ACCEPTED',
      charge: { ...charge, status: 'DECLINED' },
    });

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'DECLINED', statusReason: 'DECLINED' },
    });
    expect(stock()).toBe(10);
    expect(store.data.deliveries.size).toBe(0);
  });

  test('keeps a pending charge processing and remembers its id', async () => {
    const { fake, pay, stock } = setup();
    fake.respond({
      kind: 'ACCEPTED',
      charge: { ...charge, status: 'PENDING' },
    });

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'PROCESSING', gatewayTransactionId: 'charge-1' },
    });
    expect(stock()).toBe(9);
  });

  test('never releases the unit when the outcome is unknown', async () => {
    const { pay, stock, releases } = setup();

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'PROCESSING' },
    });
    expect(stock()).toBe(9);
    expect(releases()).toBe(0);
  });

  test.each([
    ['REJECTED_CREDENTIALS', 'GATEWAY_CREDENTIALS'],
    ['REJECTED', 'REJECTED_BY_GATEWAY'],
  ] as const)('releases once after %s', async (kind, statusReason) => {
    const { fake, pay, stock, releases } = setup();
    fake.respond({ kind });

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'ERROR', statusReason },
    });
    expect(stock()).toBe(10);
    expect(releases()).toBe(1);
  });

  test('keeps the unit when a rejection cannot be confirmed', async () => {
    const { fake, pay, releases } = setup();
    fake.respond({ kind: 'REJECTED' });
    fake.failLookups();

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'PROCESSING' },
    });
    expect(releases()).toBe(0);
  });

  test('applies the charge found for a rejected request', async () => {
    const { fake, pay, releases } = setup();
    fake.respond({ kind: 'REJECTED' });
    fake.charges.set(charge.id, charge);

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'APPROVED' },
    });
    expect(releases()).toBe(0);
  });

  test.each([
    ['a finished', aTransaction({ status: 'APPROVED' })],
    [
      'an already submitted',
      aReservedTransaction({ submittedAt: '2026-01-10T12:00:00.000Z' }),
    ],
  ])('returns %s transaction without charging', async (_, stored) => {
    const { store, fake, pay } = setup();
    store.data.transactions.set(stored.id, stored);

    await expect(pay(command)).resolves.toEqual({ ok: true, value: stored });
    expect(fake.requests).toHaveLength(0);
    expect(store.calls).not.toContain('claim');
  });

  test('charges once when the request is repeated', async () => {
    const { fake, pay, stock } = setup();
    fake.respond({ kind: 'ACCEPTED', charge });

    await pay(command);
    await pay(command);

    expect(fake.requests).toHaveLength(1);
    expect(stock()).toBe(9);
  });

  test('charges once when two requests run together', async () => {
    const { fake, pay, stock } = setup();
    fake.respond({ kind: 'ACCEPTED', charge });

    await Promise.all([pay(command), pay(command)]);

    expect(fake.requests).toHaveLength(1);
    expect(stock()).toBe(9);
  });

  test('does not charge when another request holds the claim', async () => {
    const { fake, store, dependencies } = setup();
    const pay = processPayment({
      ...dependencies,
      ledger: {
        ...store.ledger,
        claim: async (input) => {
          await store.ledger.claim({ ...input, submitClaimId: 'other' });
          return { ok: true, value: 'NOT_CLAIMABLE' };
        },
      },
    });

    await expect(pay(command)).resolves.toMatchObject({
      value: { submitClaimId: 'other' },
    });
    expect(fake.requests).toHaveLength(0);
  });

  test.each(['reserve', 'claim'] as const)(
    'charges once when %s was written but reported a failure',
    async (operation) => {
      const { store, fake, pay } = setup();
      store.fail(operation, { applyFirst: true });
      fake.respond({ kind: 'ACCEPTED', charge });

      await expect(pay(command)).resolves.toMatchObject({
        value: { status: 'APPROVED' },
      });
      expect(fake.requests).toHaveLength(1);
    },
  );

  test('claims again when the first claim was not written', async () => {
    const { store, fake, pay } = setup();
    store.fail('claim');
    fake.respond({
      kind: 'ACCEPTED',
      charge: aCharge({ reference: 'tx-1_id-1' }),
    });

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'APPROVED' },
    });
    expect(fake.requests).toHaveLength(1);
  });

  test('sends the charge when the first claim write arrives late', async () => {
    const { store, fake, dependencies } = setup();
    fake.respond({ kind: 'ACCEPTED', charge });
    const late: Parameters<CheckoutLedger['claim']>[0][] = [];
    const pay = processPayment({
      ...dependencies,
      ledger: {
        ...store.ledger,
        claim: async (input) => {
          const [first] = late;
          if (!first) {
            late.push(input);
            return { ok: false, error: { code: 'SERVICE_BUSY' } };
          }
          await store.ledger.claim(first);
          return store.ledger.claim(input);
        },
      },
    });

    await expect(pay(command)).resolves.toMatchObject({
      value: { status: 'APPROVED' },
    });
    expect(fake.requests).toHaveLength(1);
  });

  test.each([false, true])(
    'releases once when the first release fails, applied: %s',
    async (applyFirst) => {
      const { store, fake, pay, stock } = setup();
      store.fail('release', { applyFirst });
      fake.respond({ kind: 'REJECTED_CREDENTIALS' });

      await expect(pay(command)).resolves.toMatchObject({
        value: { status: 'ERROR', statusReason: 'GATEWAY_CREDENTIALS' },
      });
      expect(stock()).toBe(10);
    },
  );

  test('counts the time budget from the start of the request', async () => {
    const { store, fake, clock, dependencies } = setup();
    const pay = processPayment({
      ...dependencies,
      ledger: {
        ...store.ledger,
        reserve: (input) => {
          clock.advance(8_000);
          return store.ledger.reserve(input);
        },
      },
    });

    await expect(pay(command)).resolves.toEqual(busy);
    expect(fake.requests).toHaveLength(0);
  });

  test.each([
    [0, 8000],
    [10_000, 8000],
    [16_000, 2000],
  ])(
    'after a claim that takes %i ms gives the send %i ms',
    async (claimTakes, timeLimitMs) => {
      const { store, fake, clock, dependencies } = setup();
      const pay = processPayment({
        ...dependencies,
        ledger: {
          ...store.ledger,
          claim: (input: Parameters<CheckoutLedger['claim']>[0]) => {
            clock.advance(claimTakes);
            return store.ledger.claim(input);
          },
        },
      });

      await pay(command);

      expect(fake.requests).toEqual([expect.objectContaining({ timeLimitMs })]);
    },
  );

  test.each([
    [0, 8000],
    [10_000, 8000],
    [10_001, 7999],
    [17_999, 1],
  ])('leaves a send that starts at %i ms %i ms', (elapsed, limit) => {
    const startedAt = new Date(0);

    expect(chargeTimeLimit(startedAt, new Date(elapsed))).toBe(limit);
  });

  test('stops after two claim attempts', async () => {
    const { store, pay } = setup();
    store.fail('claim');
    store.fail('claim');

    await expect(pay(command)).resolves.toEqual(busy);
    expect(store.calls.filter((call) => call === 'claim')).toHaveLength(2);
  });

  test.each([
    ['the reservation is not written', [['reserve', 0]]],
    ['the reservation cannot be read back', [['findTransaction', 1]]],
    [
      'the claim is not written twice',
      [
        ['claim', 0],
        ['claim', 0],
      ],
    ],
    [
      'a failed claim cannot be read back',
      [
        ['claim', 0],
        ['findTransaction', 2],
      ],
    ],
  ] as const)('does not charge when %s', async (_, failures) => {
    const { store, fake, pay } = setup();
    for (const [operation, after] of failures) {
      store.fail(operation, { after });
    }

    await expect(pay(command)).resolves.toEqual(busy);
    expect(fake.requests).toHaveLength(0);
  });

  test('does not claim once the time budget is spent', async () => {
    const { store, fake, clock, dependencies } = setup();
    const customers: CustomerRepository = {
      findById: (id) => {
        clock.advance(8_000);
        return store.customers.findById(id);
      },
    };

    await expect(
      processPayment({ ...dependencies, customers })(command),
    ).resolves.toEqual(busy);
    expect(store.calls).not.toContain('claim');
    expect(fake.requests).toHaveLength(0);
  });

  test('reports a failed read after charging', async () => {
    const { store, fake, pay } = setup();
    store.fail('findTransaction', { after: 2 });
    fake.respond({ kind: 'ACCEPTED', charge });

    await expect(pay(command)).resolves.toEqual(busy);
    expect(fake.requests).toHaveLength(1);
  });

  test('refuses to charge a reservation without a reference', async () => {
    const { store, fake, pay } = setup();
    store.data.transactions.set('tx-1', aTransaction({ status: 'PROCESSING' }));

    await expect(pay(command)).resolves.toEqual(busy);
    expect(fake.requests).toHaveLength(0);
  });

  test('reports a sold out product without charging', async () => {
    const { store, fake, pay } = setup();
    store.data.products.set('product-1', aProduct({ stock: 0 }));

    await expect(pay(command)).resolves.toEqual({
      ok: false,
      error: { code: 'OUT_OF_STOCK' },
    });
    expect(fake.requests).toHaveLength(0);
  });

  test('answers TRANSACTION_NOT_FOUND without charging', async () => {
    const { store, fake, pay } = setup();
    store.data.transactions.clear();

    await expect(pay(command)).resolves.toEqual({
      ok: false,
      error: { code: 'TRANSACTION_NOT_FOUND' },
    });
    expect(fake.requests).toHaveLength(0);
  });

  test('answers CUSTOMER_NOT_FOUND without charging', async () => {
    const { store, fake, pay } = setup();
    store.data.transactions.set('tx-1', aReservedTransaction());
    store.data.customers.clear();

    await expect(pay(command)).resolves.toEqual({
      ok: false,
      error: { code: 'CUSTOMER_NOT_FOUND' },
    });
    expect(fake.requests).toHaveLength(0);
  });

  test('takes no unit when the customer of a pending transaction is gone', async () => {
    const { store, fake, pay, stock } = setup();
    store.data.customers.clear();

    await expect(pay(command)).resolves.toEqual(busy);
    expect(fake.requests).toHaveLength(0);
    expect(stock()).toBe(10);
  });
});
