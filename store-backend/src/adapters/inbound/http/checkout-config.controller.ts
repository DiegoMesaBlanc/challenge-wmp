import { Controller, Get, Inject } from '@nestjs/common';

import { GET_CHECKOUT_CONFIG } from '../../../app.tokens.js';
import type { getCheckoutConfig as getCheckoutConfigUseCase } from '../../../application/use-cases/get-checkout-config.js';
import { unwrap } from './unwrap.js';

@Controller('checkout/config')
export class CheckoutConfigController {
  constructor(
    @Inject(GET_CHECKOUT_CONFIG)
    private readonly getCheckoutConfig: ReturnType<
      typeof getCheckoutConfigUseCase
    >,
  ) {}

  @Get()
  read() {
    return unwrap(this.getCheckoutConfig());
  }
}
