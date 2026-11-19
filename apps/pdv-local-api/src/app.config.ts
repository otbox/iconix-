import { INestApplication, ValidationPipe } from '@nestjs/common';

// Extraído do bootstrap para ser reaproveitado nos testes e2e, como no
// backend: eles criam a aplicação pelo Test.createTestingModule().
export function configureApp(app: INestApplication): void {
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
