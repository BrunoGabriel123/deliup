import './load-root-env';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { ProblemDetailsFilter } from './common/problem.filter';
import { requestIdMiddleware } from './common/request-id';
import { ENV } from './env.token';
import type { AppEnv } from '@deliup/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: new Logger(), rawBody: true });
  const env = app.get<AppEnv>(ENV);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cookieParser(env.COOKIE_SECRET));
  app.enableCors({ origin: env.corsOrigins, credentials: true });
  app.setGlobalPrefix('api/v1', {
    exclude: ['health/live', 'health/ready', 'docs', 'docs-json'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.enableShutdownHooks();
  if (env.swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Deliup API')
        .setDescription('API do Deliup. Valores financeiros são sempre recalculados no servidor.')
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('docs', app, document);
  }
  await app.listen(env.PORT);
}

void bootstrap();
