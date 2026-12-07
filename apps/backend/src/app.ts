import express from 'express';
import type { AppDatabase } from './db/index.js';
import { errorHandler } from './middleware/errors.js';
import { catalogRouter } from './routes/catalog.js';
import { healthRouter } from './routes/health.js';
import { inventoryRouter } from './routes/inventory.js';
import { ordersRouter } from './routes/orders.js';
import { syncRouter } from './routes/sync.js';

export function createApp(db: AppDatabase) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use('/health', healthRouter(db));
  app.use('/catalog', catalogRouter(db));
  app.use('/inventario', inventoryRouter(db));
  app.use('/sync', syncRouter(db));
  app.use('/pedidos', ordersRouter(db));

  app.use((_request, response) => response.status(404).json({ error: { code: 'NOT_FOUND', message: 'No se encontró la ruta.' } }));
  app.use(errorHandler);
  return app;
}
