import type { Product } from '../../domain/entities/product.js';
import { CURRENCY } from '../../domain/entities/currency-codes.js';

// Test products. Images are served by the frontend.
export const SEED_CATALOG: readonly Product[] = [
  {
    id: 'wireless-headphones',
    name: 'Wireless headphones',
    description: 'Over-ear headphones with 30 hours of battery.',
    priceInCents: 8_990_000,
    currency: CURRENCY.COP,
    stock: 10,
    imageUrl: '/images/wireless-headphones.svg',
  },
  {
    id: 'mechanical-keyboard',
    name: 'Mechanical keyboard',
    description: 'Compact keyboard with tactile switches.',
    priceInCents: 12_990_000,
    currency: CURRENCY.COP,
    stock: 5,
    imageUrl: '/images/mechanical-keyboard.svg',
  },
  {
    id: 'sport-watch',
    name: 'Sport watch',
    description: 'Water resistant watch with heart rate tracking.',
    priceInCents: 19_990_000,
    currency: CURRENCY.COP,
    stock: 3,
    imageUrl: '/images/sport-watch.svg',
  },
];
