import { Router } from 'express';
import type { AppDatabase } from '../db/index.js';
import { HttpError } from '../middleware/errors.js';

export function ordersRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    const orders = db.prepare(`SELECT o.id, o.device_id, o.created_at, o.total_cents,
      p.method AS payment_method, p.amount_cents AS paid_cents
      FROM orders o JOIN payments p ON p.order_id = o.id
      ORDER BY o.created_at DESC LIMIT 100`).all();
    response.json(orders);
  });

  router.get('/:id', (request, response) => {
    const order = db.prepare(`SELECT o.id, o.device_id, o.created_at, o.total_cents,
      p.id AS payment_id, p.method AS payment_method, p.amount_cents AS paid_cents, p.created_at AS paid_at
      FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.id = ?`).get(request.params.id) as Record<string, unknown> | undefined;
    if (!order) throw new HttpError(404, 'No se encontró el pedido.', 'NOT_FOUND');

    const items = db.prepare(`SELECT oi.*, pr.name AS product_name FROM order_items oi
      JOIN products pr ON pr.id = oi.product_id WHERE oi.order_id = ?`).all(request.params.id) as Array<Record<string, unknown>>;
    const getModifiers = db.prepare(`SELECT oim.*, mo.name AS option_name FROM order_item_modifiers oim
      JOIN modifier_options mo ON mo.id = oim.modifier_option_id WHERE oim.order_item_id = ?`);
    const withModifiers = items.map((item) => ({ ...item, modifiers: getModifiers.all(item.id) }));
    response.json({ ...order, items: withModifiers });
  });

  return router;
}
