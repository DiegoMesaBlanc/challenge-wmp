import { CURRENCIES } from '../../../../shared/constants/currency/currency';
import type { HttpClient } from '../../../../shared/api/http-client/http-client.types';
import {
  readInteger,
  readList,
  readOneOf,
  readRecord,
  readString,
} from '../../../../shared/api/response-reader/response-reader';
import type { Product } from '../../types/product.types';
import type { CatalogApi } from './catalog-api.types';

const parseProduct = (value: unknown): Product => {
  const record = readRecord(value);
  return {
    id: readString(record, 'id'),
    name: readString(record, 'name'),
    description: readString(record, 'description'),
    priceInCents: readInteger(record, 'priceInCents'),
    currency: readOneOf(record, 'currency', CURRENCIES),
    stock: readInteger(record, 'stock'),
    imageUrl: readString(record, 'imageUrl'),
  };
};

export const createCatalogApi = (client: HttpClient): CatalogApi => ({
  listProducts: async () =>
    readList(await client.get(['products'])).map(parseProduct),
});
