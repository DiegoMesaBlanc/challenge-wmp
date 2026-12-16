import type { Amounts } from '../entities/amounts.js';
import type { Fees } from '../entities/fees.js';

export const computeAmounts = (
  priceInCents: number,
  quantity: number,
  { baseFeeInCents, deliveryFeeInCents }: Fees,
): Amounts => {
  const productInCents = priceInCents * quantity;

  return {
    productInCents,
    baseFeeInCents,
    deliveryFeeInCents,
    totalInCents: productInCents + baseFeeInCents + deliveryFeeInCents,
    currency: 'COP',
  };
};
