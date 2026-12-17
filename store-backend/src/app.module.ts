import { Logger, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { CheckoutConfigController } from './adapters/inbound/http/checkout-config.controller.js';
import { ErrorFilter } from './adapters/inbound/http/error.filter.js';
import { HealthController } from './adapters/inbound/http/health.controller.js';
import { ProductsController } from './adapters/inbound/http/products.controller.js';
import { StockController } from './adapters/inbound/http/stock.controller.js';
import { createDynamoClient } from './adapters/outbound/persistence/create-dynamo-client.js';
import type { PersistenceContext } from './adapters/outbound/persistence/persistence.types.js';
import { createProductRepository } from './adapters/outbound/persistence/product-repository.js';
import {
  APP_CONFIG,
  GET_CHECKOUT_CONFIG,
  GET_PRODUCT,
  GET_STOCK,
  LIST_PRODUCTS,
  LIST_STOCK,
  PERSISTENCE,
  PRODUCT_REPOSITORY,
} from './app.tokens.js';
import { getCheckoutConfig } from './application/use-cases/get-checkout-config.js';
import { getProduct } from './application/use-cases/get-product.js';
import { getStock } from './application/use-cases/get-stock.js';
import { listProducts } from './application/use-cases/list-products.js';
import { listStock } from './application/use-cases/list-stock.js';
import type { AppConfig } from './infrastructure/config/config.types.js';
import { loadConfig } from './infrastructure/config/load-config.js';

const createPersistence = (config: AppConfig): PersistenceContext => {
  const logger = new Logger('Persistence');

  return {
    client: createDynamoClient({
      region: config.region,
      endpoint: config.dynamoEndpoint,
    }),
    tables: config.tables,
    reportFailure: (failure) => logger.error(failure),
  };
};

@Module({
  controllers: [
    HealthController,
    ProductsController,
    StockController,
    CheckoutConfigController,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ErrorFilter },
    { provide: APP_CONFIG, useFactory: () => loadConfig(process.env) },
    {
      provide: PERSISTENCE,
      useFactory: createPersistence,
      inject: [APP_CONFIG],
    },
    {
      provide: PRODUCT_REPOSITORY,
      useFactory: createProductRepository,
      inject: [PERSISTENCE],
    },
    {
      provide: LIST_PRODUCTS,
      useFactory: listProducts,
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: GET_PRODUCT,
      useFactory: getProduct,
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: LIST_STOCK,
      useFactory: listStock,
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: GET_STOCK,
      useFactory: getStock,
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: GET_CHECKOUT_CONFIG,
      useFactory: ({ checkout }: AppConfig) => getCheckoutConfig(checkout),
      inject: [APP_CONFIG],
    },
  ],
})
export class AppModule {}
