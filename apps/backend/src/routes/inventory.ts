import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/index.js';
import { HttpError } from '../middleware/errors.js';

const movementSchema = z.object({
  id: z.uuid(),
  device_id: z.uuid(),
  inventory_item_id: z.string().min(1),
  type: z.enum(['entrada', 'salida']),
  quantity_scaled: z.number().int().positive(),
  reason: z.string().trim().min(1).max(120),
  created_at: z.iso.datetime(),
}).strict();

export function inventoryRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    response.json(db.prepare('SELECT * FROM inventory_items ORDER BY name').all());
  });

  router.post('/movimientos', (request, response) => {
    const parsed = movementSchema.safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, 'Los datos del movimiento no son válidos.', 'VALIDATION_ERROR');
    const movement = parsed.data;
    const transaction = db.transaction(() => {
      const previous = db.prepare('SELECT id FROM inventory_movements WHERE id = ?').get(movement.id);
      if (previous) return { duplicate: true };

      db.prepare('INSERT OR IGNORE INTO devices (id, created_at) VALUES (?, ?)').run(movement.device_id, movement.created_at);
      const delta = movement.type === 'entrada' ? movement.quantity_scaled : -movement.quantity_scaled;
      const changed = db.prepare('UPDATE inventory_items SET quantity_scaled = quantity_scaled + ?, updated_at = ? WHERE id = ? AND quantity_scaled + ? >= 0')
        .run(delta, movement.created_at, movement.inventory_item_id, delta);
      if (changed.changes === 0) {
        const exists = db.prepare('SELECT id FROM inventory_items WHERE id = ?').get(movement.inventory_item_id);
        if (!exists) throw new HttpError(404, 'No se encontró el insumo.', 'INVENTORY_ITEM_NOT_FOUND');
        throw new HttpError(409, 'El movimiento dejaría existencias negativas.', 'INSUFFICIENT_INVENTORY');
      }
      db.prepare(`INSERT INTO inventory_movements
        (id, device_id, inventory_item_id, type, quantity_scaled, reason, reference_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`)
        .run(movement.id, movement.device_id, movement.inventory_item_id, movement.type, movement.quantity_scaled, movement.reason, movement.created_at);
      return { duplicate: false };
    });

    const result = transaction();
    response.status(result.duplicate ? 200 : 201).json({ ok: true, ...result, movement_id: movement.id });
  });

  return router;
}
