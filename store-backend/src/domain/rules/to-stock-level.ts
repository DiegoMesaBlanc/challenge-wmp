import type { Product } from '../entities/product.js';
import type { StockLevel } from '../entities/stock-level.js';

export const toStockLevel = ({ id, stock }: Product): StockLevel => ({
  productId: id,
  units: stock,
});
