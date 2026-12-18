import type { STOCK_LEVEL } from '../constants/stock-level/stock-level';

export type StockLevel = (typeof STOCK_LEVEL)[keyof typeof STOCK_LEVEL];
