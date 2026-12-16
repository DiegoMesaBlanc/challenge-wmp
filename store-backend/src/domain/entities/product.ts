import type { Currency } from './currency.js';

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priceInCents: number;
  readonly currency: Currency;
  readonly stock: number;
  readonly imageUrl: string;
}
