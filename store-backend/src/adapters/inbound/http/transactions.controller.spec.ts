import type { Response } from 'express';
import { describe, expect, jest, test } from '@jest/globals';

import { DOMAIN_ERROR } from '../../../domain/errors/domain-error-codes.js';
import { TRANSACTION_STATUS } from '../../../domain/entities/transaction-status-values.js';
import type { Transaction } from '../../../domain/entities/transaction.js';
import { err, ok } from '../../../domain/result/result.js';
import { aTransaction } from '../../../testing/fixtures.js';
import { DomainFailure } from './domain-failure.js';
import { toTransactionView } from './presenters.js';
import { TransactionsController } from './transactions.controller.js';

const card = {
  cardToken: 'tok_1',
  acceptanceToken: 'acc_1',
  personalDataToken: 'per_1',
  installments: 1,
};

const setup = (transaction: Transaction) => {
  const createTransaction = jest.fn(async (_input?: unknown) =>
    ok(transaction),
  );
  const processPayment = jest.fn(async (_input?: unknown) => ok(transaction));
  const getTransaction = jest.fn(async (_input?: unknown) => ok(transaction));
  const controller = new TransactionsController(
    createTransaction as never,
    processPayment as never,
    getTransaction as never,
  );
  const response = { status: jest.fn() };
  return {
    controller,
    createTransaction,
    processPayment,
    getTransaction,
    response: response as unknown as Response,
    status: response.status,
  };
};

describe('TransactionsController', () => {
  test('answers a view of the transaction, never the stored record', async () => {
    const transaction = aTransaction();
    const { controller, getTransaction } = setup(transaction);

    await expect(controller.find(transaction.id)).resolves.toEqual(
      toTransactionView(transaction),
    );
    expect(getTransaction).toHaveBeenCalledWith(transaction.id);
  });

  test('turns a domain failure into an exception for the error filter', async () => {
    const { controller, getTransaction } = setup(aTransaction());
    getTransaction.mockResolvedValueOnce(
      err({ code: DOMAIN_ERROR.TRANSACTION_NOT_FOUND }) as never,
    );

    await expect(controller.find('x')).rejects.toThrow(DomainFailure);
  });

  test('passes the validated order to the use case that creates it', async () => {
    const transaction = aTransaction();
    const { controller, createTransaction } = setup(transaction);
    const command = { transactionId: transaction.id } as never;

    await expect(controller.create(command)).resolves.toEqual(
      toTransactionView(transaction),
    );
    expect(createTransaction).toHaveBeenCalledWith(command);
  });

  test('takes the transaction id of the payment from the path, not from the body', async () => {
    const transaction = aTransaction({ status: TRANSACTION_STATUS.APPROVED });
    const { controller, processPayment, response, status } = setup(transaction);

    await controller.pay(transaction.id, card, response);

    expect(processPayment).toHaveBeenCalledWith({
      ...card,
      transactionId: transaction.id,
    });
    expect(status).not.toHaveBeenCalled();
  });

  test('answers 202 while the gateway has not given a final answer', async () => {
    const transaction = aTransaction({
      status: TRANSACTION_STATUS.PROCESSING,
    });
    const { controller, response, status } = setup(transaction);

    await controller.pay(transaction.id, card, response);

    expect(status).toHaveBeenCalledWith(202);
  });
});
