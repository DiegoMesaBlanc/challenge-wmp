import { CARD_BRAND } from '../../constants/card-brand/card-brand';
import type { CardBrand } from '../../types/card-brand.types';

const MASTERCARD_CLASSIC = { from: 51, to: 55 } as const;
const MASTERCARD_SERIES_2 = { from: 2221, to: 2720 } as const;

const isBetween = (value: number, range: { from: number; to: number }) =>
  value >= range.from && value <= range.to;

// The brand follows from the first digits, so it shows while the number is
// still being typed. Spaces and dashes in what was typed are ignored.
export const detectCardBrand = (typed: string): CardBrand | undefined => {
  const digits = typed.replace(/\D/g, '');
  if (digits.startsWith('4')) return CARD_BRAND.VISA;

  const isMastercard =
    (digits.length >= 2 &&
      isBetween(Number(digits.slice(0, 2)), MASTERCARD_CLASSIC)) ||
    (digits.length >= 4 &&
      isBetween(Number(digits.slice(0, 4)), MASTERCARD_SERIES_2));
  return isMastercard ? CARD_BRAND.MASTERCARD : undefined;
};
