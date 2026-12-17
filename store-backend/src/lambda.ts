import { configure } from '@codegenie/serverless-express';
import { NestFactory } from '@nestjs/core';

import type { Context, Handler } from 'aws-lambda';

import { configureApp } from './adapters/inbound/http/configure-app.js';
import { APP_CONFIG } from './app.tokens.js';
import { AppModule } from './app.module.js';
import type { AppConfig } from './infrastructure/config/config.types.js';

let serverPromise: Promise<Handler> | undefined;

const bootstrap = async (): Promise<Handler> => {
  const app = await NestFactory.create(AppModule, { abortOnError: false });

  configureApp(app, app.get<AppConfig>(APP_CONFIG).allowedOrigins);
  await app.init();

  const expressApp = app.getHttpAdapter().getInstance();

  return configure({
    app: expressApp,
  });
};

export const handler: Handler = async (event: unknown, context: Context) => {
  // A failed start is not cached, so the next invocation tries again.
  serverPromise ??= bootstrap().catch((error: unknown) => {
    serverPromise = undefined;
    throw error;
  });

  const server = await serverPromise;

  return server(event, context, () => undefined);
};
