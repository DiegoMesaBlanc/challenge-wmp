import { Controller, Get, Inject, Param } from '@nestjs/common';

import { GET_TRANSACTION } from '../../../app.tokens.js';
import type { getTransaction as getTransactionUseCase } from '../../../application/use-cases/get-transaction.js';
import { toTransactionView } from './presenters.js';
import { idSchema } from './schemas.js';
import { unwrap } from './unwrap.js';
import { ValidationPipe } from './validation.pipe.js';

@Controller('transactions')
export class TransactionsController {
  constructor(
    @Inject(GET_TRANSACTION)
    private readonly getTransaction: ReturnType<typeof getTransactionUseCase>,
  ) {}

  @Get(':id')
  async find(@Param('id', new ValidationPipe(idSchema)) id: string) {
    return toTransactionView(unwrap(await this.getTransaction(id)));
  }
}
