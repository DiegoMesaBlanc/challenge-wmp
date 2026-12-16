import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

import type { PaymentEventVerifier } from '../../../domain/ports/payment-event-verifier.js';
import { err, ok } from '../../../domain/result/result.js';
import { DOMAIN_ERROR } from '../../../domain/errors/domain-error-codes.js';

// Loose objects: the checksum reads fields that are not listed here.
const event = z.object({
  data: z.looseObject({
    transaction: z.looseObject({ reference: z.string().min(1) }),
  }),
  timestamp: z.number().int(),
  signature: z.object({
    properties: z.array(z.string()).min(1).max(20),
    checksum: z.string(),
  }),
});

const signedValue = z.union([z.string(), z.number()]);

// Only objects are walked: nothing is read from a function or a primitive.
const valueAt = (data: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>(
      (current, key) =>
        typeof current === 'object' && current !== null
          ? (current as Record<string, unknown>)[key]
          : undefined,
      data,
    );

const sameDigest = (received: string, expected: string): boolean => {
  const given = Buffer.from(received.toLowerCase());
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
};

export const createPaymentEventVerifier = (
  eventsSecret: string,
): PaymentEventVerifier => ({
  verify: (payload) => {
    const rejected = err({ code: DOMAIN_ERROR.INVALID_EVENT_SIGNATURE });
    const parsed = event.safeParse(payload);
    if (!parsed.success) return rejected;

    const { data, timestamp, signature } = parsed.data;
    const values = signature.properties.map((path) =>
      signedValue.safeParse(valueAt(data, path)),
    );
    if (values.some((value) => !value.success)) return rejected;

    const signed = values.map((value) => value.data).join('');
    const expected = createHash('sha256')
      .update(`${signed}${timestamp}${eventsSecret}`)
      .digest('hex');
    return sameDigest(signature.checksum, expected)
      ? ok({ reference: data.transaction.reference })
      : rejected;
  },
});
