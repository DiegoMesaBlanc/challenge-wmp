import { createHash } from 'node:crypto';
import type { z } from 'zod';

import type { DomainError } from '../../../domain/errors/domain-error.js';
import type {
  ChargeOutcome,
  ChargeRequest,
  PaymentGateway,
} from '../../../domain/ports/payment-gateway.js';
import { andThen, err, map, ok } from '../../../domain/result/result.js';
import type { Result } from '../../../domain/result/result.types.js';
import { boundedRequest } from './bounded-request.js';
import { chargeListReply, chargeReply } from './charge-schema.js';
import type {
  GatewayFailure,
  GatewayReply,
  PaymentGatewaySettings,
} from './payment.types.js';

const READ_LIMIT_MS = 5000;

const integritySignature = (
  { reference, amountInCents, currency }: ChargeRequest,
  secret: string,
): string =>
  createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${secret}`)
    .digest('hex');

const toBody = (request: ChargeRequest, secret: string) => ({
  acceptance_token: request.acceptanceToken,
  accept_personal_auth: request.personalDataToken,
  amount_in_cents: request.amountInCents,
  currency: request.currency,
  customer_email: request.customerEmail,
  payment_method: {
    type: 'CARD',
    token: request.cardToken,
    installments: request.installments,
  },
  reference: request.reference,
  signature: integritySignature(request, secret),
});

// Only a clear refusal counts: a timeout or a conflict may have left a charge.
const toRefusal = (status: number): ChargeOutcome => {
  if (status === 401 || status === 403) return { kind: 'REJECTED_CREDENTIALS' };

  const refused =
    status >= 400 && status < 500 && status !== 408 && status !== 409;
  return refused ? { kind: 'REJECTED' } : { kind: 'UNKNOWN' };
};

export const createPaymentGateway = (
  settings: PaymentGatewaySettings,
): PaymentGateway => {
  const busy = err({ code: 'SERVICE_BUSY' as const });

  const send = async (
    operation: GatewayFailure['operation'],
    path: string,
    init: RequestInit,
    timeLimitMs: number,
  ): Promise<GatewayReply | undefined> => {
    try {
      // Inside the try: a rejected header value is quoted in the error message.
      const headers = new Headers(init.headers);
      headers.set('authorization', `Bearer ${settings.privateKey}`);
      return await boundedRequest(
        `${settings.apiUrl}${path}`,
        { ...init, headers },
        timeLimitMs,
      );
    } catch (error) {
      // fetch failures may come from another realm, so no instanceof here.
      const { name } = Object(error) as Partial<Error>;
      settings.reportFailure({ operation, name: name ?? 'UnknownError' });
      return undefined;
    }
  };

  const reportReply = (
    operation: GatewayFailure['operation'],
    { status }: GatewayReply,
  ): void =>
    settings.reportFailure({
      operation,
      name: 'UnexpectedReply',
      httpStatusCode: status,
    });

  const read = async <T>(
    path: string,
    schema: z.ZodType<T>,
  ): Promise<Result<T, DomainError>> => {
    const reply = await send('FIND', path, {}, READ_LIMIT_MS);
    if (!reply) return busy;

    const parsed =
      reply.status === 200 ? schema.safeParse(reply.body) : undefined;
    if (parsed?.success) return ok(parsed.data);

    reportReply('FIND', reply);
    return busy;
  };

  return {
    createCharge: async (request) => {
      const reply = await send(
        'CREATE',
        '/transactions',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(toBody(request, settings.integritySecret)),
        },
        request.timeLimitMs,
      );
      if (!reply) return { kind: 'UNKNOWN' };

      const accepted =
        reply.status >= 200 && reply.status < 300
          ? chargeReply.safeParse(reply.body)
          : undefined;
      if (accepted?.success) {
        return { kind: 'ACCEPTED', charge: accepted.data.data };
      }

      reportReply('CREATE', reply);
      return toRefusal(reply.status);
    },

    findChargeById: async (id) =>
      map(
        await read(`/transactions/${encodeURIComponent(id)}`, chargeReply),
        ({ data }) => data,
      ),

    findChargeByReference: async (reference) =>
      andThen(
        await read(
          `/transactions?${new URLSearchParams({ reference }).toString()}`,
          chargeListReply,
        ),
        ({ data }) => {
          const found = data.find((charge) => charge.reference === reference);
          // A list without the reference asked for proves nothing.
          if (found || data.length === 0) return ok(found);

          settings.reportFailure({
            operation: 'FIND',
            name: 'UnmatchedReference',
          });
          return busy;
        },
      ),
  };
};
