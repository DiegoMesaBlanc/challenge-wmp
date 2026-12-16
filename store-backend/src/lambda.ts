import { configure } from '@codegenie/serverless-express';
import { NestFactory } from '@nestjs/core';

import type { Callback, Context, Handler } from 'aws-lambda';

import { AppModule } from './app.module.js';

let server: Handler;

const bootstrap = async (): Promise<Handler> => {
  const app = await NestFactory.create(AppModule);

  await app.init();

  const expressApp = app.getHttpAdapter().getInstance();

  return configure({
    app: expressApp,
  });
};

export const handler: Handler = async (
  event: any,
  context: Context,
  callback: Callback,
) => {
  server = server ?? (await bootstrap());

  return server(event, context, callback);
};
