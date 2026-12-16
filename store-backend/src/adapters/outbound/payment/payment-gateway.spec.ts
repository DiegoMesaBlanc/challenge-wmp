import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';

import type {
  ReceivedRequest,
  StubReply,
  StubServer,
} from '../../../../test/support/stub-dynamo.types.js';
import { startStubServer } from '../../../../test/support/stub-server.js';
import { fakeTimers, nextEvent } from '../../../../test/support/stub-waits.js';
import type { ChargeRequest } from '../../../domain/ports/payment-gateway.js';
import { boundedRequest } from './bounded-request.js';
import { chargeReply } from './charge-schema.js';
import { createPaymentGateway } from './payment-gateway.js';
import type { GatewayFailure } from './payment.types.js';

const request: ChargeRequest = {
  reference: 'tx-1_ref',
  amountInCents: 10_290_000,
  currency: 'COP',
  customerEmail: 'ada@example.com',
  cardToken: 'card-token',
  acceptanceToken: 'acceptance-token',
  personalDataToken: 'personal-token',
  installments: 2,
  timeLimitMs: 2000,
};

const transaction = {
  id: 'charge-1',
  reference: 'tx-1_ref',
  status: 'APPROVED',
  amount_in_cents: 10_290_000,
  currency: 'COP',
};

const charge = {
  id: 'charge-1',
  reference: 'tx-1_ref',
  status: 'APPROVED',
  amountInCents: 10_290_000,
  currency: 'COP',
};

const busy = { ok: false, error: { code: 'SERVICE_BUSY' } };

describe('createPaymentGateway', () => {
  let stub: StubServer;
  let requests: ReceivedRequest[];
  let failures: GatewayFailure[];
  let gateway: ReturnType<typeof createPaymentGateway>;

  beforeEach(async () => {
    requests = [];
    failures = [];
    stub = await startStubServer((received) => requests.push(received));
    gateway = createPaymentGateway({
      apiUrl: `${stub.endpoint}/v1`,
      privateKey: 'private-key',
      integritySecret: 'integrity-secret',
      reportFailure: (failure) => failures.push(failure),
    });
  });

  afterEach(async () => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    await stub.close();
  });

  test('sends the signed charge with the private key', async () => {
    stub.reply({ status: 201, body: { data: transaction } });

    await expect(gateway.createCharge(request)).resolves.toEqual({
      kind: 'ACCEPTED',
      charge,
    });

    expect(requests).toEqual([
      expect.objectContaining({ method: 'POST', url: '/v1/transactions' }),
    ]);
    expect(requests[0]?.headers.authorization).toBe('Bearer private-key');
    expect(requests[0]?.headers['content-type']).toBe('application/json');
    expect(JSON.parse(requests[0]?.body ?? '')).toEqual({
      acceptance_token: 'acceptance-token',
      accept_personal_auth: 'personal-token',
      amount_in_cents: 10_290_000,
      currency: 'COP',
      customer_email: 'ada@example.com',
      payment_method: { type: 'CARD', token: 'card-token', installments: 2 },
      reference: 'tx-1_ref',
      // SHA-256 of "tx-1_ref10290000COPintegrity-secret".
      signature:
        '78b0a6b4c0cf4dfbfb1934862dce93038d8cecf381d518ac1ba01df51d609f67',
    });
    expect(failures).toEqual([]);
  });

  test.each([
    [401, 'REJECTED_CREDENTIALS'],
    [403, 'REJECTED_CREDENTIALS'],
    [400, 'REJECTED'],
    [422, 'REJECTED'],
    [429, 'REJECTED'],
    [408, 'UNKNOWN'],
    [409, 'UNKNOWN'],
    [500, 'UNKNOWN'],
    [503, 'UNKNOWN'],
  ])('answers %i with %s and reports the status', async (status, kind) => {
    stub.reply({ status, body: { error: { reason: 'ada@example.com' } } });

    await expect(gateway.createCharge(request)).resolves.toEqual({ kind });
    expect(failures).toStrictEqual([
      {
        operation: 'CREATE',
        name: 'UnexpectedReply',
        httpStatusCode: status,
      },
    ]);
  });

  test.each([
    ['a body that is not JSON', { status: 201, body: 'not json' }],
    ['a charge without id', { status: 201, body: { data: {} } }],
    [
      'a charge under a server error',
      { status: 500, body: { data: transaction } },
    ],
    [
      'an unknown status',
      { status: 201, body: { data: { ...transaction, status: 'OTHER' } } },
    ],
    [
      'a fraction of a cent',
      { status: 201, body: { data: { ...transaction, amount_in_cents: 1.5 } } },
    ],
    [
      'an empty charge id',
      { status: 201, body: { data: { ...transaction, id: '' } } },
    ],
  ] satisfies [string, StubReply][])(
    'keeps the outcome unknown after %s',
    async (_, reply) => {
      stub.reply(reply);

      await expect(gateway.createCharge(request)).resolves.toEqual({
        kind: 'UNKNOWN',
      });
    },
  );

  test('reads the status of a refusal whose body is not JSON', async () => {
    stub.reply({ status: 403, body: '<html></html>' });

    await expect(gateway.createCharge(request)).resolves.toEqual({
      kind: 'REJECTED_CREDENTIALS',
    });
  });

  test('clears its timer once the reply is read', async () => {
    const started = jest.spyOn(globalThis, 'setTimeout');
    const cleared = jest.spyOn(globalThis, 'clearTimeout');

    await boundedRequest(stub.endpoint, {}, 1234);

    const index = started.mock.calls.findIndex(([, ms]) => ms === 1234);
    expect(cleared).toHaveBeenCalledWith(
      started.mock.results[index]?.value as NodeJS.Timeout,
    );
  });

  test('never follows a redirect', async () => {
    stub.reply({
      status: 307,
      body: {},
      headers: { location: `${stub.endpoint}/elsewhere` },
    });

    await expect(gateway.createCharge(request)).resolves.toEqual({
      kind: 'UNKNOWN',
    });
    expect(requests).toHaveLength(1);
    expect(failures).toStrictEqual([
      { operation: 'CREATE', name: 'TypeError' },
    ]);
  });

  test.each([
    [
      'a charge that is never answered',
      'hang',
      2000,
      () => gateway.createCharge(request),
      { kind: 'UNKNOWN' },
    ],
    [
      'a charge whose body never ends',
      'stall',
      2000,
      () => gateway.createCharge(request),
      { kind: 'UNKNOWN' },
    ],
    [
      'a search by id',
      'hang',
      5000,
      () => gateway.findChargeById('charge-1'),
      busy,
    ],
    [
      'a search by reference',
      'hang',
      5000,
      () => gateway.findChargeByReference('tx-1_ref'),
      busy,
    ],
  ] as const)(
    'ends %s at its time limit',
    async (_, reply, limit, call, outcome) => {
      stub.reply(reply);
      const fetched = jest.spyOn(globalThis, 'fetch');
      fakeTimers();

      let settled = false;
      const result = call().finally(() => (settled = true));
      while (requests.length === 0) await nextEvent();
      // A stalled reply has to reach the client before the clock moves.
      if (reply === 'stall') await fetched.mock.results[0]?.value;
      await jest.advanceTimersByTimeAsync(limit - 1);
      await nextEvent();
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);

      await expect(result).resolves.toEqual(outcome);
      expect(requests).toHaveLength(1);
      expect(failures).toEqual([
        expect.objectContaining({ name: 'AbortError' }),
      ]);
    },
  );

  test('never takes an empty list under a server error as no charge', async () => {
    stub.reply({ status: 500, body: { data: [] } });

    await expect(gateway.findChargeByReference('tx-1_ref')).resolves.toEqual(
      busy,
    );
  });

  test('reports a key that cannot be sent without repeating it', async () => {
    const broken = createPaymentGateway({
      apiUrl: `${stub.endpoint}/v1`,
      privateKey: 'private-first\nprivate-second',
      integritySecret: 'integrity-secret',
      reportFailure: (failure) => failures.push(failure),
    });

    await expect(broken.createCharge(request)).resolves.toEqual({
      kind: 'UNKNOWN',
    });
    await expect(broken.findChargeById('charge-1')).resolves.toEqual(busy);
    expect(requests).toHaveLength(0);
    expect(JSON.stringify(failures)).not.toContain('private-');
  });

  test('ends a request that the server never resolves', async () => {
    stub.reply('hang');
    fakeTimers();

    const failure = boundedRequest(stub.endpoint, {}, 100).catch(
      (error: unknown) => error,
    );
    while (requests.length === 0) await nextEvent();
    await jest.advanceTimersByTimeAsync(100);

    await expect(failure).resolves.toMatchObject({ name: 'AbortError' });
  });

  test('reads the amount of a charge under its domain name', () => {
    expect(chargeReply.parse({ data: transaction })).toEqual({ data: charge });
  });

  test('finds a charge by id, encoding it into the path', async () => {
    stub.reply({ status: 200, body: { data: transaction } });

    await expect(gateway.findChargeById('a/b?c')).resolves.toEqual({
      ok: true,
      value: charge,
    });
    expect(requests[0]?.url).toBe('/v1/transactions/a%2Fb%3Fc');
  });

  test.each([404, 500])(
    'cannot answer a search by id on %i',
    async (status) => {
      stub.reply({ status, body: {} });

      await expect(gateway.findChargeById('charge-1')).resolves.toEqual(busy);
      expect(failures).toStrictEqual([
        { operation: 'FIND', name: 'UnexpectedReply', httpStatusCode: status },
      ]);
    },
  );

  test.each([
    ['the matching charge', [transaction], { ok: true, value: charge }],
    ['nothing for an empty list', [], { ok: true, value: undefined }],
    ['busy for a list without it', [{ ...transaction, reference: 'x' }], busy],
  ])('answers a search by reference with %s', async (_, data, outcome) => {
    stub.reply({ status: 200, body: { data } });

    await expect(gateway.findChargeByReference('tx-1_ref')).resolves.toEqual(
      outcome,
    );
  });

  test('encodes the reference into the query', async () => {
    stub.reply({ status: 200, body: { data: [] } });

    await gateway.findChargeByReference('a&b=c d');

    expect(requests[0]?.url).toBe('/v1/transactions?reference=a%26b%3Dc+d');
  });
});
