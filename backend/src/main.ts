import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ZodExceptionFilter } from './infra/filters/zod.exception-filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalFilters(new ZodExceptionFilter());
  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`Colab Backend running at http://localhost:${port}`);
}
bootstrap();
