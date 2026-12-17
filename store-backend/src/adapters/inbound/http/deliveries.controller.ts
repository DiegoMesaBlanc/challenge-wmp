import { Controller, Get, Inject, Param } from '@nestjs/common';

import { GET_DELIVERY } from '../../../app.tokens.js';
import type { getDelivery as getDeliveryUseCase } from '../../../application/use-cases/get-delivery.js';
import { toDeliveryView } from './presenters.js';
import { idSchema } from './schemas.js';
import { unwrap } from './unwrap.js';
import { ValidationPipe } from './validation.pipe.js';

@Controller('deliveries')
export class DeliveriesController {
  constructor(
    @Inject(GET_DELIVERY)
    private readonly getDelivery: ReturnType<typeof getDeliveryUseCase>,
  ) {}

  @Get(':id')
  async find(@Param('id', new ValidationPipe(idSchema)) id: string) {
    return toDeliveryView(unwrap(await this.getDelivery(id)));
  }
}
