import { INestApplication, ValidationPipe } from '@nestjs/common';

// Extraído do bootstrap para ser reaproveitado nos testes e2e, que criam a
// aplicação via Test.createTestingModule() e não passam por main.ts.
export function configureApp(app: INestApplication): void {
  // O ERP também pode rodar dentro do WebView do Tauri, que possui uma
  // origem diferente do backend local.
  app.enableCors();
  app.setGlobalPrefix('api/v1', { exclude: ['/'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
