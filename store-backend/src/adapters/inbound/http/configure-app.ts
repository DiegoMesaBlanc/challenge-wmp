import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

const CORS_MAX_AGE_SECONDS = 600;

// Shared by the local server and the Lambda handler, so both answer alike.
export const configureApp = (
  app: INestApplication,
  allowedOrigins: readonly string[],
): void => {
  app.use(helmet());
  // Exact origins only; an empty list allows no browser origin at all.
  app.enableCors({
    origin: [...allowedOrigins],
    methods: ['GET', 'POST'],
    maxAge: CORS_MAX_AGE_SECONDS,
  });
};
