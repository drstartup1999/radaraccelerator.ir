import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { BackupService } from './backup.service.js';

/** While a restore replaces the database, every request but the health check gets 503 (P-67). */
@Injectable()
export class MaintenanceMiddleware implements NestMiddleware {
  constructor(private readonly backup: BackupService) {}

  use(req: Request, res: Response, next: NextFunction) {
    if (this.backup.restoring && !req.path.startsWith('/health')) {
      res.status(503).setHeader('Retry-After', '60').json({ statusCode: 503, message: 'سامانه در حال بازیابی از نسخه‌ی پشتیبان است. چند دقیقه بعد دوباره تلاش کنید.' });
      return;
    }
    next();
  }
}
