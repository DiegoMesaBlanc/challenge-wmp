import type { Currency } from '../../types/currency.types';

// The interface is in English, and so is the way the amount is written.
const PRICE_LOCALE = 'en-US';

// Amounts travel in cents; the currency used here has no fraction to show.
export const formatPrice = (
  amountInCents: number,
  currency: Currency,
): string =>
  new Intl.NumberFormat(PRICE_LOCALE, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amountInCents / 100);
