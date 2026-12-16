import { describe, expect, test } from '@jest/globals';
import { createHash } from 'node:crypto';

import { createPaymentEventVerifier } from './event-verifier.js';

const transaction = {
  id: 'charge-1',
  reference: 'tx-1_ref',
  status: 'APPROVED',
  amount_in_cents: 10_290_000,
};
const properties = [
  'transaction.id',
  'transaction.status',
  'transaction.amount_in_cents',
];

// An event whose checksum is right for the given signed text.
const event = (
  signed = 'charge-1APPROVED10290000',
  paths: readonly string[] = properties,
  secret = 'events-secret',
  timestamp = 1_700_000_000,
  extra: Record<string, unknown> = {},
) => ({
  data: { transaction: { ...transaction, ...extra } },
  timestamp,
  signature: {
    properties: paths,
    checksum: createHash('sha256')
      .update(`${signed}${timestamp}${secret}`)
      .digest('hex'),
  },
});

const verifier = createPaymentEventVerifier('events-secret');

describe('createPaymentEventVerifier', () => {
  test.each(['toLowerCase', 'toUpperCase'] as const)(
    'accepts a signed event with a %s checksum',
    (toCase) => {
      const signed = event();
      const checksum = signed.signature.checksum[toCase]();

      expect(
        verifier.verify({
          ...signed,
          signature: { ...signed.signature, checksum },
        }),
      ).toEqual({ ok: true, value: { reference: 'tx-1_ref' } });
    },
  );

  // Where a guard is under test, the checksum is right for a reader without it.
  test.each([
    [
      'a changed amount',
      {
        ...event(),
        data: { transaction: { ...transaction, amount_in_cents: 1 } },
      },
    ],
    ['another secret', event(undefined, undefined, 'other-secret')],
    [
      'a short checksum',
      { ...event(), signature: { properties, checksum: 'abc' } },
    ],
    ['a missing value', event('undefined', ['transaction.missing'])],
    ['a prototype member', event('Object', ['constructor.name'])],
    ['an object value', event('[object Object]', ['transaction'])],
    [
      'a path through null',
      event('undefined', ['transaction.x.y'], undefined, undefined, {
        x: null,
      }),
    ],
    [
      'a boolean value',
      event('true', ['transaction.x'], undefined, undefined, { x: true }),
    ],
    ['a fractional timestamp', event(undefined, undefined, undefined, 1.5)],
    ['no properties', event('', [])],
    [
      'more than 20 properties',
      event('charge-1'.repeat(21), Array<string>(21).fill('transaction.id')),
    ],
    [
      'an empty reference',
      { ...event(), data: { transaction: { ...transaction, reference: '' } } },
    ],
    ['no signature', { data: { transaction }, timestamp: 1_700_000_000 }],
    ['no payload', undefined],
    ['null', null],
    ['text', 'event'],
  ])('refuses %s', (_, payload) => {
    expect(verifier.verify(payload)).toEqual({
      ok: false,
      error: { code: 'INVALID_EVENT_SIGNATURE' },
    });
  });
});
