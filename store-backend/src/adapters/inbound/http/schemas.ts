import { z } from 'zod';

// Seeded product ids are readable slugs.
export const productIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

// Transactions, customers and deliveries are named by a UUID.
export const idSchema = z.uuid();
