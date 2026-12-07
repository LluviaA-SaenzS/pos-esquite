import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AppDatabase } from '../db/index.js';
import { HttpError } from '../middleware/errors.js';

const createProductSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  category: z.string().trim().min(1).max(40),
  variant_label: z.string().trim().max(80).nullable().optional(),
  volume_ml: z.number().int().positive().nullable().optional(),
  price_cents: z.number().int().nonnegative(),
}).strict();

const recipesSchema = z.object({
  components: z.array(z.object({
    inventory_item_id: z.string().min(1),
    quantity_scaled: z.number().int().positive(),
  }).strict()).min(1),
}).strict();

const updateProductSchema = createProductSchema.omit({ id: true }).partial().extend({
  active: z.union([z.literal(0), z.literal(1)]).optional(),
}).strict();

export function catalogRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    const products = db.prepare('SELECT * FROM products WHERE active = 1 ORDER BY category, name, volume_ml').all();
    const groups = db.prepare('SELECT * FROM modifier_groups ORDER BY product_id, sort_order').all();
    const options = db.prepare('SELECT * FROM modifier_options WHERE active = 1 ORDER BY group_id, sort_order').all();
    const recipes = db.prepare('SELECT * FROM recipes').all();
    const lastUpdated = db.prepare('SELECT MAX(updated_at) AS updated_at FROM products').get() as { updated_at: string | null };
    response.json({ version: lastUpdated.updated_at, products, modifier_groups: groups, modifier_options: options, recipes });
  });

  router.post('/products', (request, response) => {
    const parsed = createProductSchema.safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, 'Los datos del producto no son válidos.', 'VALIDATION_ERROR');
    const product = parsed.data;
    const id = product.id ?? crypto.randomUUID();
    const updatedAt = new Date().toISOString();
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as (typeof product & { id: string; active: number; updated_at: string }) | undefined;
    if (existing) {
      const sameProduct = existing.name === product.name && existing.category === product.category &&
        existing.variant_label === (product.variant_label ?? null) && existing.volume_ml === (product.volume_ml ?? null) &&
        existing.price_cents === product.price_cents;
      if (!sameProduct) throw new HttpError(409, 'El identificador ya pertenece a otro producto.', 'PRODUCT_ID_CONFLICT');
      response.status(200).json(existing);
      return;
    }
    db.prepare(`INSERT INTO products (id, name, description, category, variant_label, volume_ml, price_cents, active, updated_at)
      VALUES (@id, @name, @description, @category, @variant_label, @volume_ml, @price_cents, 1, @updated_at)`)
      .run({ id, name: product.name, description: product.description ?? null, category: product.category,
        variant_label: product.variant_label ?? null, volume_ml: product.volume_ml ?? null,
        price_cents: product.price_cents, updated_at: updatedAt });
    response.status(201).json({ id, ...product, active: 1, updated_at: updatedAt });
  });

  router.patch('/products/:id', (request, response) => {
    const parsed = updateProductSchema.safeParse(request.body);
    if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) throw new HttpError(400, 'Los datos del producto no son válidos.', 'VALIDATION_ERROR');
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(request.params.id);
    if (!existing) throw new HttpError(404, 'No se encontró el producto.', 'NOT_FOUND');
    const fields = parsed.data;
    const assignments = Object.keys(fields).map((field) => `${field} = @${field}`).join(', ');
    db.prepare(`UPDATE products SET ${assignments}, updated_at = @updated_at WHERE id = @id`).run({ ...fields, updated_at: new Date().toISOString(), id: request.params.id });
    response.json(db.prepare('SELECT * FROM products WHERE id = ?').get(request.params.id));
  });

  router.delete('/products/:id', (request, response) => {
    const result = db.prepare('UPDATE products SET active = 0, updated_at = ? WHERE id = ? AND active = 1').run(new Date().toISOString(), request.params.id);
    if (result.changes === 0) throw new HttpError(404, 'No se encontró el producto.', 'NOT_FOUND');
    response.status(204).end();
  });

  router.put('/products/:id/recetas', (request, response) => {
    const parsed = recipesSchema.safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, 'La receta debe contener al menos un insumo y cantidades positivas.', 'VALIDATION_ERROR');
    const exists = db.prepare('SELECT id FROM products WHERE id = ? AND active = 1').get(request.params.id);
    if (!exists) throw new HttpError(404, 'No se encontró el producto.', 'NOT_FOUND');
    if (new Set(parsed.data.components.map((component) => component.inventory_item_id)).size !== parsed.data.components.length) {
      throw new HttpError(400, 'La receta repite un insumo.', 'DUPLICATE_RECIPE_COMPONENT');
    }

    const transaction = db.transaction(() => {
      for (const component of parsed.data.components) {
        const inventoryItem = db.prepare('SELECT id FROM inventory_items WHERE id = ?').get(component.inventory_item_id);
        if (!inventoryItem) throw new HttpError(400, 'La receta referencia un insumo inexistente.', 'INVENTORY_ITEM_NOT_FOUND');
      }
      db.prepare('DELETE FROM recipes WHERE product_id = ?').run(request.params.id);
      const insert = db.prepare('INSERT INTO recipes (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled) VALUES (?, ?, NULL, ?, ?)');
      for (const component of parsed.data.components) insert.run(randomUUID(), request.params.id, component.inventory_item_id, component.quantity_scaled);
      db.prepare('UPDATE products SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), request.params.id);
    });
    transaction();
    response.json({ ok: true, product_id: request.params.id, components: parsed.data.components });
  });

  router.put('/options/:id/recetas', (request, response) => {
    const parsed = recipesSchema.safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, 'La receta debe contener al menos un insumo y cantidades positivas.', 'VALIDATION_ERROR');
    const exists = db.prepare(`SELECT mo.id, mg.product_id FROM modifier_options mo
      JOIN modifier_groups mg ON mg.id = mo.group_id WHERE mo.id = ? AND mo.active = 1`).get(request.params.id) as { id: string; product_id: string } | undefined;
    if (!exists) throw new HttpError(404, 'No se encontró la opción.', 'NOT_FOUND');
    if (new Set(parsed.data.components.map((component) => component.inventory_item_id)).size !== parsed.data.components.length) {
      throw new HttpError(400, 'La receta repite un insumo.', 'DUPLICATE_RECIPE_COMPONENT');
    }

    const transaction = db.transaction(() => {
      for (const component of parsed.data.components) {
        const inventoryItem = db.prepare('SELECT id FROM inventory_items WHERE id = ?').get(component.inventory_item_id);
        if (!inventoryItem) throw new HttpError(400, 'La receta referencia un insumo inexistente.', 'INVENTORY_ITEM_NOT_FOUND');
      }
      db.prepare('DELETE FROM recipes WHERE modifier_option_id = ?').run(request.params.id);
      const insert = db.prepare('INSERT INTO recipes (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled) VALUES (?, NULL, ?, ?, ?)');
      for (const component of parsed.data.components) insert.run(randomUUID(), request.params.id, component.inventory_item_id, component.quantity_scaled);
      db.prepare('UPDATE products SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), exists.product_id);
    });
    transaction();
    response.json({ ok: true, option_id: request.params.id, components: parsed.data.components });
  });

  return router;
}
