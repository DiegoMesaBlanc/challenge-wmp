import { ApiError } from '../../../../shared/api/api-error/api-error';
import { API_ERROR } from '../../../../shared/api/api-error/api-error-codes';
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

// The images are served by this same site from /images, so the path must stay
// there: another host (two slashes) or a way out of the folder (..) is refused.
const IMAGE_PATH = /^\/images\/(?!.*\.\.)[\w./-]+$/;

const readImagePath = (record: Record<string, unknown>): string => {
  const path = readString(record, 'imageUrl');
  if (IMAGE_PATH.test(path)) return path;
  throw new ApiError(API_ERROR.INVALID_RESPONSE);
};

const parseProduct = (value: unknown): Product => {
  const record = readRecord(value);
  return {
    id: readString(record, 'id'),
    name: readString(record, 'name'),
    description: readString(record, 'description'),
    priceInCents: readInteger(record, 'priceInCents'),
    currency: readOneOf(record, 'currency', CURRENCIES),
    stock: readInteger(record, 'stock'),
    imageUrl: readImagePath(record),
  };
};

export const createCatalogApi = (client: HttpClient): CatalogApi => ({
  listProducts: async () =>
    readList(await client.get(['products'])).map(parseProduct),
});
