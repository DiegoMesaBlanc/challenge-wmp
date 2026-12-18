import type { CardBrand } from '../../types/card-brand.types';
import { CARD_BRAND } from '../card-brand/card-brand';

// The logo shown for each brand, and the name that is read out for it.
export const CARD_BRAND_LOGO = {
  [CARD_BRAND.VISA]: { src: '/images/cards/visa.svg', name: 'Visa' },
  [CARD_BRAND.MASTERCARD]: {
    src: '/images/cards/mastercard.svg',
    name: 'Mastercard',
  },
} as const satisfies Record<CardBrand, { src: string; name: string }>;
