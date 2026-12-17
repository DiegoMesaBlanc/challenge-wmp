import { z } from 'zod';
import { TRANSACTION_STATUS } from '../../../domain/entities/transaction-status-values.js';

const charge = z
  .object({
    id: z.string().min(1),
    reference: z.string(),
    status: z.enum([
      TRANSACTION_STATUS.PENDING,
      TRANSACTION_STATUS.APPROVED,
      TRANSACTION_STATUS.DECLINED,
      TRANSACTION_STATUS.VOIDED,
      TRANSACTION_STATUS.ERROR,
    ]),
    amount_in_cents: z.number().int(),
    currency: z.string(),
  })
  .transform(({ amount_in_cents: amountInCents, ...rest }) => ({
    ...rest,
    amountInCents,
  }));

export const chargeReply = z.object({ data: charge });

export const chargeListReply = z.object({ data: z.array(charge) });
