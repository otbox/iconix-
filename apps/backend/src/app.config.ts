import { INestApplication, ValidationPipe } from '@nestjs/common';

// Extraído do bootstrap para ser reaproveitado nos testes e2e, que criam a
// aplicação via Test.createTestingModule() e não passam por main.ts.
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1', { exclude: ['/'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
