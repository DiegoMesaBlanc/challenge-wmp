import { Controller, Get, Inject, Param } from '@nestjs/common';

import { GET_CUSTOMER } from '../../../app.tokens.js';
import type { getCustomer as getCustomerUseCase } from '../../../application/use-cases/get-customer.js';
import { toCustomerView } from './presenters.js';
import { idSchema } from './schemas.js';
import { unwrap } from './unwrap.js';
import { ValidationPipe } from './validation.pipe.js';

@Controller('customers')
export class CustomersController {
  constructor(
    @Inject(GET_CUSTOMER)
    private readonly getCustomer: ReturnType<typeof getCustomerUseCase>,
  ) {}

  @Get(':id')
  async find(@Param('id', new ValidationPipe(idSchema)) id: string) {
    return toCustomerView(unwrap(await this.getCustomer(id)));
  }
}
