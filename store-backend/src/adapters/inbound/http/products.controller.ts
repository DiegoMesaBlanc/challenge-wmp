import { Controller, Get, Inject, Param } from '@nestjs/common';

import { GET_PRODUCT, LIST_PRODUCTS } from '../../../app.tokens.js';
import type { getProduct as getProductUseCase } from '../../../application/use-cases/get-product.js';
import type { listProducts as listProductsUseCase } from '../../../application/use-cases/list-products.js';
import { productIdSchema } from './schemas.js';
import { unwrap } from './unwrap.js';
import { ValidationPipe } from './validation.pipe.js';

@Controller('products')
export class ProductsController {
  constructor(
    @Inject(LIST_PRODUCTS)
    private readonly listProducts: ReturnType<typeof listProductsUseCase>,
    @Inject(GET_PRODUCT)
    private readonly getProduct: ReturnType<typeof getProductUseCase>,
  ) {}

  @Get()
  async list() {
    return unwrap(await this.listProducts());
  }

  @Get(':id')
  async find(@Param('id', new ValidationPipe(productIdSchema)) id: string) {
    return unwrap(await this.getProduct(id));
  }
}
