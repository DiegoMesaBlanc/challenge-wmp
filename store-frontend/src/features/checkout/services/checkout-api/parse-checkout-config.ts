import { CURRENCIES } from '../../../../shared/constants/currency/currency';
import {
  readInteger,
  readOneOf,
  readRecord,
  readString,
} from '../../../../shared/api/response-reader/response-reader';
import type { CheckoutConfig } from '../../types/checkout-config.types';

export const parseCheckoutConfig = (value: unknown): CheckoutConfig => {
  const record = readRecord(value);
  const fees = readRecord(record.fees);
  return {
    fees: {
      baseFeeInCents: readInteger(fees, 'baseFeeInCents'),
      deliveryFeeInCents: readInteger(fees, 'deliveryFeeInCents'),
    },
    currency: readOneOf(record, 'currency', CURRENCIES),
    paymentApiUrl: readString(record, 'paymentApiUrl'),
    publicKey: readString(record, 'publicKey'),
  };
};
