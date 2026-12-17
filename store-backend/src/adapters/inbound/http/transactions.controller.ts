import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';

import {
  CREATE_TRANSACTION,
  GET_TRANSACTION,
  PROCESS_PAYMENT,
} from '../../../app.tokens.js';
import type { createTransaction as createTransactionUseCase } from '../../../application/use-cases/create-transaction.js';
import type { getTransaction as getTransactionUseCase } from '../../../application/use-cases/get-transaction.js';
import type { processPayment as processPaymentUseCase } from '../../../application/use-cases/process-payment.js';
import { TRANSACTION_STATUS } from '../../../domain/entities/transaction-status-values.js';
import { LimitRate } from './rate-limit.decorators.js';
import { toTransactionView } from './presenters.js';
import { WRITE_LIMIT } from './rate-limits.js';
import { createTransactionSchema, idSchema, paymentSchema } from './schemas.js';
import { unwrap } from './unwrap.js';
import { ValidationPipe } from './validation.pipe.js';

@Controller('transactions')
export class TransactionsController {
  constructor(
    @Inject(CREATE_TRANSACTION)
    private readonly createTransaction: ReturnType<
      typeof createTransactionUseCase
    >,
    @Inject(PROCESS_PAYMENT)
    private readonly processPayment: ReturnType<typeof processPaymentUseCase>,
    @Inject(GET_TRANSACTION)
    private readonly getTransaction: ReturnType<typeof getTransactionUseCase>,
  ) {}

  @Post()
  @LimitRate(WRITE_LIMIT)
  async create(
    @Body(new ValidationPipe(createTransactionSchema))
    command: z.infer<typeof createTransactionSchema>,
  ) {
    return toTransactionView(unwrap(await this.createTransaction(command)));
  }

  @Post(':id/payment')
  @LimitRate(WRITE_LIMIT)
  @HttpCode(HttpStatus.OK)
  async pay(
    @Param('id', new ValidationPipe(idSchema)) id: string,
    @Body(new ValidationPipe(paymentSchema))
    card: z.infer<typeof paymentSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const transaction = unwrap(
      await this.processPayment({ ...card, transactionId: id }),
    );
    // Still waiting for the gateway: the caller asks again later.
    if (transaction.status === TRANSACTION_STATUS.PROCESSING) {
      response.status(HttpStatus.ACCEPTED);
    }
    return toTransactionView(transaction);
  }

  @Get(':id')
  async find(@Param('id', new ValidationPipe(idSchema)) id: string) {
    return toTransactionView(unwrap(await this.getTransaction(id)));
  }
}
