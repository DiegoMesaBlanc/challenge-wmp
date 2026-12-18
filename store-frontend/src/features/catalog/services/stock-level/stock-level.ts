import {
  LOW_STOCK_LIMIT,
  STOCK_LEVEL,
} from '../../constants/stock-level/stock-level';
import type { StockLevel } from '../../types/stock-level.types';

export const stockLevel = (stock: number): StockLevel => {
  if (stock <= 0) return STOCK_LEVEL.OUT;
  if (stock <= LOW_STOCK_LIMIT) return STOCK_LEVEL.LOW;
  return STOCK_LEVEL.OK;
};
