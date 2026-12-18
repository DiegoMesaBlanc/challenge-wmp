import type { CURRENCY } from '../constants/currency/currency';

export type Currency = (typeof CURRENCY)[keyof typeof CURRENCY];
