import { Controller, Get, Inject, Param } from '@nestjs/common';

import { GET_STOCK, LIST_STOCK } from '../../../app.tokens.js';
import type { getStock as getStockUseCase } from '../../../application/use-cases/get-stock.js';
import type { listStock as listStockUseCase } from '../../../application/use-cases/list-stock.js';
import { productIdSchema } from './schemas.js';
import { unwrap } from './unwrap.js';
import { ValidationPipe } from './validation.pipe.js';

@Controller('stock')
export class StockController {
  constructor(
    @Inject(LIST_STOCK)
    private readonly listStock: ReturnType<typeof listStockUseCase>,
    @Inject(GET_STOCK)
    private readonly getStock: ReturnType<typeof getStockUseCase>,
  ) {}

  @Get()
  async list() {
    return unwrap(await this.listStock());
  }

  @Get(':productId')
  async find(
    @Param('productId', new ValidationPipe(productIdSchema)) productId: string,
  ) {
    return unwrap(await this.getStock(productId));
  }
}
