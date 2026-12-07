import { Router } from 'express';
import type { AppDatabase } from '../db/index.js';

export function healthRouter(db: AppDatabase): Router {
  const router = Router();
  router.get('/', (_request, response) => {
    db.prepare('SELECT 1').get();
    response.json({ status: 'ok', database: 'ok' });
  });
  return router;
}
