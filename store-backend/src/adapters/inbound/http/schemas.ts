import { z } from 'zod';

// Seeded product ids are readable slugs.
export const productIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

// Transactions, customers and deliveries are named by a UUID.
export const idSchema = z.uuid();

const text = (max: number) => z.string().trim().min(1).max(max);

// Only these fields are accepted: amounts and statuses are never sent by the browser.
export const createTransactionSchema = z.strictObject({
  transactionId: idSchema,
  productId: productIdSchema,
  customer: z.strictObject({
    fullName: text(100),
    email: z.email().max(254),
    phone: z.string().regex(/^\+?[0-9]{7,15}$/),
  }),
  delivery: z.strictObject({
    address: text(200),
    city: text(80),
    region: text(80),
  }),
});

// Tokens come from the gateway: printable characters, no spaces.
const token = z
  .string()
  .max(500)
  .regex(/^[\x21-\x7e]+$/);

export const paymentSchema = z.strictObject({
  cardToken: token,
  acceptanceToken: token,
  personalDataToken: token,
  installments: z.int().min(1).max(36),
});
