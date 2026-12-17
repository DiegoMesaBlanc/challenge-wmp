import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';

import { HANDLE_PAYMENT_EVENT } from '../../../app.tokens.js';
import type { handlePaymentEvent as handlePaymentEventUseCase } from '../../../application/use-cases/handle-payment-event.js';
import { unwrap } from './unwrap.js';

@Controller('webhooks/payment-events')
export class WebhooksController {
  constructor(
    @Inject(HANDLE_PAYMENT_EVENT)
    private readonly handlePaymentEvent: ReturnType<
      typeof handlePaymentEventUseCase
    >,
  ) {}

  // The signature is checked inside the use case; the body is untrusted.
  @Post()
  @HttpCode(HttpStatus.OK)
  async receive(@Body() event: unknown) {
    unwrap(await this.handlePaymentEvent(event));
    return { received: true };
  }
}
