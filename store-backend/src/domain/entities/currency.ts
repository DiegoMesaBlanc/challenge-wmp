import type { CURRENCY } from './currency-codes.js';

export type Currency = (typeof CURRENCY)[keyof typeof CURRENCY];
