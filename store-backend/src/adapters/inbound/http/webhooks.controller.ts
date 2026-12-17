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
import { SkipRateLimit } from './rate-limit.decorators.js';
import { unwrap } from './unwrap.js';

// The gateway retries from a few addresses; a limit here could drop a real event.
// The signature check is what keeps strangers out.
@SkipRateLimit()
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
