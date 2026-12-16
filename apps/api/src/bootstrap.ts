import { BadRequestException, StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

/** Shared by main.ts and tests so both run the exact same pipeline. */
export function configureApp(app: INestApplication): INestApplication {
  app.use(cookieParser());
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      // One readable Persian message for the form, plus per-field messages.
      exceptionFactory: (issues) => {
        const fields: Record<string, string> = {};
        for (const i of issues) {
          const key = (i.path ?? []).map((p) => (typeof p === 'object' ? String(p.key) : String(p))).join('.') || '_';
          fields[key] ??= i.message;
        }
        return new BadRequestException({ statusCode: 400, message: issues[0]?.message ?? 'ورودی نامعتبر است.', fields });
      },
    }),
  );
  app.enableShutdownHooks();
  return app;
}
