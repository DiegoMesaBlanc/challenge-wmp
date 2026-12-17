import { randomUUID } from 'node:crypto';

import { Logger, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { CheckoutConfigController } from './adapters/inbound/http/checkout-config.controller.js';
import { CustomersController } from './adapters/inbound/http/customers.controller.js';
import { DeliveriesController } from './adapters/inbound/http/deliveries.controller.js';
import { ErrorFilter } from './adapters/inbound/http/error.filter.js';
import { HealthController } from './adapters/inbound/http/health.controller.js';
import { ProductsController } from './adapters/inbound/http/products.controller.js';
import { WebhooksController } from './adapters/inbound/http/webhooks.controller.js';
import { StockController } from './adapters/inbound/http/stock.controller.js';
import { TransactionsController } from './adapters/inbound/http/transactions.controller.js';
import { createPaymentEventVerifier } from './adapters/outbound/payment/event-verifier.js';
import { createPaymentGateway } from './adapters/outbound/payment/payment-gateway.js';
import { createCheckoutLedger } from './adapters/outbound/persistence/checkout-ledger.js';
import { createDynamoClient } from './adapters/outbound/persistence/create-dynamo-client.js';
import type { PersistenceContext } from './adapters/outbound/persistence/persistence.types.js';
import { createProductRepository } from './adapters/outbound/persistence/product-repository.js';
import { createRecordRepository } from './adapters/outbound/persistence/record-repository.js';
import {
  APP_CONFIG,
  APPLY_CHARGE,
  AUDIT_LOG,
  CHECKOUT_LEDGER,
  CLOCK,
  CREATE_TRANSACTION,
  CUSTOMER_REPOSITORY,
  DELIVERY_REPOSITORY,
  EVENT_VERIFIER,
  GET_CHECKOUT_CONFIG,
  GET_CUSTOMER,
  GET_DELIVERY,
  GET_PRODUCT,
  GET_STOCK,
  GET_TRANSACTION,
  HANDLE_PAYMENT_EVENT,
  ID_GENERATOR,
  LIST_PRODUCTS,
  LIST_STOCK,
  PAYMENT_GATEWAY,
  PAYMENT_SECRETS,
  PERSISTENCE,
  PROCESS_PAYMENT,
  PRODUCT_REPOSITORY,
  RECONCILE_TRANSACTION,
  TRANSACTION_REPOSITORY,
} from './app.tokens.js';
import type { Customer } from './domain/entities/customer.js';
import type { Delivery } from './domain/entities/delivery.js';
import type { Transaction } from './domain/entities/transaction.js';
import type { AuditLog } from './domain/ports/audit-log.js';
import type { CheckoutLedger } from './domain/ports/checkout-ledger.js';
import type { Clock } from './domain/ports/clock.js';
import type { PaymentGateway } from './domain/ports/payment-gateway.js';
import type { TransactionRepository } from './domain/ports/transaction-repository.js';
import { applyCharge } from './application/services/apply-charge.js';
import { createTransaction } from './application/use-cases/create-transaction.js';
import { handlePaymentEvent } from './application/use-cases/handle-payment-event.js';
import { processPayment } from './application/use-cases/process-payment.js';
import type { IdGenerator } from './domain/ports/id-generator.js';
import type { PaymentEventVerifier } from './domain/ports/payment-event-verifier.js';
import type { CustomerRepository } from './domain/ports/customer-repository.js';
import type { ProductRepository } from './domain/ports/product-repository.js';
import { getCustomer } from './application/use-cases/get-customer.js';
import { getDelivery } from './application/use-cases/get-delivery.js';
import { getTransaction } from './application/use-cases/get-transaction.js';
import { reconcileTransaction } from './application/use-cases/reconcile-transaction.js';
import { getCheckoutConfig } from './application/use-cases/get-checkout-config.js';
import { getProduct } from './application/use-cases/get-product.js';
import { getStock } from './application/use-cases/get-stock.js';
import { listProducts } from './application/use-cases/list-products.js';
import { listStock } from './application/use-cases/list-stock.js';
import type {
  AppConfig,
  PaymentSecrets,
} from './infrastructure/config/config.types.js';
import { loadConfig } from './infrastructure/config/load-config.js';
import {
  createSsmClient,
  loadSecrets,
} from './infrastructure/config/load-secrets.js';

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
    TransactionsController,
    CustomersController,
    DeliveriesController,
    WebhooksController,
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
    {
      // Read once and kept for the life of the instance.
      provide: PAYMENT_SECRETS,
      useFactory: ({ secretsPath, region }: AppConfig) =>
        loadSecrets(secretsPath, process.env, createSsmClient({ region })),
      inject: [APP_CONFIG],
    },
    {
      provide: PAYMENT_GATEWAY,
      useFactory: ({ checkout }: AppConfig, secrets: PaymentSecrets) => {
        const logger = new Logger('PaymentGateway');
        return createPaymentGateway({
          apiUrl: checkout.paymentApiUrl,
          privateKey: secrets.privateKey,
          integritySecret: secrets.integritySecret,
          reportFailure: (failure) => logger.error(failure),
        });
      },
      inject: [APP_CONFIG, PAYMENT_SECRETS],
    },
    {
      provide: CHECKOUT_LEDGER,
      useFactory: createCheckoutLedger,
      inject: [PERSISTENCE],
    },
    { provide: CLOCK, useFactory: (): Clock => ({ now: () => new Date() }) },
    {
      provide: AUDIT_LOG,
      useFactory: (): AuditLog => {
        const logger = new Logger('Audit');
        return { paymentMismatch: (details) => logger.warn(details) };
      },
    },
    {
      provide: TRANSACTION_REPOSITORY,
      useFactory: (persistence: PersistenceContext) =>
        createRecordRepository<Transaction>(
          persistence,
          persistence.tables.transactions,
        ),
      inject: [PERSISTENCE],
    },
    {
      provide: CUSTOMER_REPOSITORY,
      useFactory: (persistence: PersistenceContext) =>
        createRecordRepository<Customer>(
          persistence,
          persistence.tables.customers,
        ),
      inject: [PERSISTENCE],
    },
    {
      provide: DELIVERY_REPOSITORY,
      useFactory: (persistence: PersistenceContext) =>
        createRecordRepository<Delivery>(
          persistence,
          persistence.tables.deliveries,
        ),
      inject: [PERSISTENCE],
    },
    {
      provide: APPLY_CHARGE,
      useFactory: (ledger: CheckoutLedger, clock: Clock, auditLog: AuditLog) =>
        applyCharge({ ledger, clock, auditLog }),
      inject: [CHECKOUT_LEDGER, CLOCK, AUDIT_LOG],
    },
    {
      provide: RECONCILE_TRANSACTION,
      useFactory: (
        transactions: TransactionRepository,
        ledger: CheckoutLedger,
        gateway: PaymentGateway,
        clock: Clock,
        charge: ReturnType<typeof applyCharge>,
      ) =>
        reconcileTransaction({
          transactions,
          ledger,
          gateway,
          clock,
          applyCharge: charge,
        }),
      inject: [
        TRANSACTION_REPOSITORY,
        CHECKOUT_LEDGER,
        PAYMENT_GATEWAY,
        CLOCK,
        APPLY_CHARGE,
      ],
    },
    {
      provide: GET_TRANSACTION,
      useFactory: (
        transactions: TransactionRepository,
        reconcile: ReturnType<typeof reconcileTransaction>,
      ) => getTransaction({ transactions, reconcile }),
      inject: [TRANSACTION_REPOSITORY, RECONCILE_TRANSACTION],
    },
    {
      provide: ID_GENERATOR,
      useFactory: (): IdGenerator => ({ generate: () => randomUUID() }),
    },
    {
      provide: CREATE_TRANSACTION,
      useFactory: (
        { checkout }: AppConfig,
        products: ProductRepository,
        customers: CustomerRepository,
        transactions: TransactionRepository,
        ledger: CheckoutLedger,
        clock: Clock,
        ids: IdGenerator,
      ) =>
        createTransaction({
          products,
          customers,
          transactions,
          ledger,
          clock,
          ids,
          fees: checkout.fees,
        }),
      inject: [
        APP_CONFIG,
        PRODUCT_REPOSITORY,
        CUSTOMER_REPOSITORY,
        TRANSACTION_REPOSITORY,
        CHECKOUT_LEDGER,
        CLOCK,
        ID_GENERATOR,
      ],
    },
    {
      provide: PROCESS_PAYMENT,
      useFactory: (
        transactions: TransactionRepository,
        customers: CustomerRepository,
        ledger: CheckoutLedger,
        gateway: PaymentGateway,
        clock: Clock,
        ids: IdGenerator,
        charge: ReturnType<typeof applyCharge>,
      ) =>
        processPayment({
          transactions,
          customers,
          ledger,
          gateway,
          clock,
          ids,
          applyCharge: charge,
        }),
      inject: [
        TRANSACTION_REPOSITORY,
        CUSTOMER_REPOSITORY,
        CHECKOUT_LEDGER,
        PAYMENT_GATEWAY,
        CLOCK,
        ID_GENERATOR,
        APPLY_CHARGE,
      ],
    },
    {
      provide: EVENT_VERIFIER,
      useFactory: ({ eventsSecret }: PaymentSecrets) =>
        createPaymentEventVerifier(eventsSecret),
      inject: [PAYMENT_SECRETS],
    },
    {
      provide: HANDLE_PAYMENT_EVENT,
      useFactory: (
        verifier: PaymentEventVerifier,
        transactions: TransactionRepository,
        reconcile: ReturnType<typeof reconcileTransaction>,
      ) => handlePaymentEvent({ verifier, transactions, reconcile }),
      inject: [EVENT_VERIFIER, TRANSACTION_REPOSITORY, RECONCILE_TRANSACTION],
    },
    {
      provide: GET_CUSTOMER,
      useFactory: getCustomer,
      inject: [CUSTOMER_REPOSITORY],
    },
    {
      provide: GET_DELIVERY,
      useFactory: getDelivery,
      inject: [DELIVERY_REPOSITORY],
    },
  ],
})
export class AppModule {}
