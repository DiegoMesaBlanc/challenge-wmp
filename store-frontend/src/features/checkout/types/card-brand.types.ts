import type { CARD_BRAND } from '../constants/card-brand/card-brand';

export type CardBrand = (typeof CARD_BRAND)[keyof typeof CARD_BRAND];
