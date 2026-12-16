import { z } from 'zod';

const charge = z
  .object({
    id: z.string().min(1),
    reference: z.string(),
    status: z.enum(['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR']),
    amount_in_cents: z.number().int(),
    currency: z.string(),
  })
  .transform(({ amount_in_cents: amountInCents, ...rest }) => ({
    ...rest,
    amountInCents,
  }));

export const chargeReply = z.object({ data: charge });

export const chargeListReply = z.object({ data: z.array(charge) });
