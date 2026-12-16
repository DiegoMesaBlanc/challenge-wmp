import { configure } from '@codegenie/serverless-express';
import { NestFactory } from '@nestjs/core';

import type { Context, Handler } from 'aws-lambda';

import { AppModule } from './app.module.js';

let serverPromise: Promise<Handler> | undefined;

const bootstrap = async (): Promise<Handler> => {
  const app = await NestFactory.create(AppModule, { abortOnError: false });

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
