import type { HttpClient } from '../../../../shared/api/http-client/http-client.types';
import type { CheckoutApi } from './checkout-api.types';
import { parseCheckoutConfig } from './parse-checkout-config';
import { parseTransaction } from './parse-transaction';

export const createCheckoutApi = (client: HttpClient): CheckoutApi => ({
  getConfig: async () =>
    parseCheckoutConfig(await client.get(['checkout', 'config'])),
  createTransaction: async (order) =>
    parseTransaction(await client.post(['transactions'], order)),
  pay: async (transactionId, payment) =>
    parseTransaction(
      await client.post(['transactions', transactionId, 'payment'], payment),
    ),
  getTransaction: async (transactionId) =>
    parseTransaction(await client.get(['transactions', transactionId])),
});
