import { NestFactory } from '@nestjs/core';
import { configureApp } from './adapters/inbound/http/configure-app.js';
import { APP_CONFIG } from './app.tokens.js';
import { AppModule } from './app.module.js';
import type { AppConfig } from './infrastructure/config/config.types.js';

const bootstrap = async () => {
  const app = await NestFactory.create(AppModule);
  configureApp(app, app.get<AppConfig>(APP_CONFIG).allowedOrigins);
  await app.listen(process.env.PORT ?? 3000);
};
await bootstrap();
