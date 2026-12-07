import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/index.js';
import { HttpError } from '../middleware/errors.js';

const modifierSchema = z.object({
  id: z.uuid(),
  modifier_option_id: z.string().min(1),
  quantity: z.number().int().positive(),
  unit_price_cents: z.number().int().nonnegative(),
  subtotal_cents: z.number().int().nonnegative(),
}).strict();

const orderItemSchema = z.object({
  id: z.uuid(),
  product_id: z.string().min(1),
  quantity: z.number().int().positive(),
  unit_price_cents: z.number().int().nonnegative(),
  subtotal_cents: z.number().int().nonnegative(),
  modifiers: z.array(modifierSchema),
}).strict();

const saleSchema = z.object({
  operation_id: z.uuid(),
  device_id: z.uuid(),
  order: z.object({
    id: z.uuid(),
    created_at: z.iso.datetime(),
    total_cents: z.number().int().nonnegative(),
    items: z.array(orderItemSchema).min(1),
  }).strict(),
  payment: z.object({
    id: z.uuid(),
    order_id: z.uuid(),
    method: z.enum(['efectivo', 'tarjeta']),
    amount_cents: z.number().int().nonnegative(),
    created_at: z.iso.datetime(),
  }).strict(),
  movements: z.array(z.object({
    id: z.uuid(),
    inventory_item_id: z.string().min(1),
    type: z.literal('salida'),
    quantity_scaled: z.number().int().positive(),
    reason: z.literal('venta'),
    created_at: z.iso.datetime(),
  }).strict()),
}).strict();

type Sale = z.infer<typeof saleSchema>;
type Item = Sale['order']['items'][number];

function reject(status: number, message: string, code: string): never {
  throw new HttpError(status, message, code);
}

export function syncRouter(db: AppDatabase): Router {
  const router = Router();

  router.post('/ventas', (request, response) => {
    const parsed = saleSchema.safeParse(request.body);
    if (!parsed.success) throw new HttpError(400, 'El paquete de venta no es válido.', 'VALIDATION_ERROR');
    const sale = parsed.data;
    if (sale.operation_id !== sale.order.id || sale.payment.order_id !== sale.order.id) {
      throw new HttpError(400, 'Los identificadores de la operación no coinciden.', 'INVALID_REFERENCES');
    }

    const transaction = db.transaction(() => {
      const prior = db.prepare('SELECT result_json FROM sync_receipts WHERE operation_id = ?').get(sale.operation_id) as { result_json: string } | undefined;
      if (prior) return { ...(JSON.parse(prior.result_json) as object), duplicate: true };

      const calculatedTotal = validatePricesAndModifiers(db, sale);
      if (calculatedTotal !== sale.order.total_cents || sale.payment.amount_cents !== calculatedTotal) {
        reject(400, 'El total del pedido no coincide con sus productos y opciones.', 'TOTAL_MISMATCH');
      }
      validateInventoryMovements(db, sale);

      const timestamp = new Date().toISOString();
      db.prepare('INSERT OR IGNORE INTO devices (id, created_at) VALUES (?, ?)').run(sale.device_id, timestamp);
      db.prepare('INSERT INTO orders (id, device_id, created_at, total_cents) VALUES (?, ?, ?, ?)')
        .run(sale.order.id, sale.device_id, sale.order.created_at, sale.order.total_cents);
      const insertItem = db.prepare(`INSERT INTO order_items
        (id, order_id, product_id, quantity, unit_price_cents, subtotal_cents) VALUES (?, ?, ?, ?, ?, ?)`);
      const insertModifier = db.prepare(`INSERT INTO order_item_modifiers
        (id, order_item_id, modifier_option_id, quantity, unit_price_cents, subtotal_cents) VALUES (?, ?, ?, ?, ?, ?)`);
      for (const item of sale.order.items) {
        insertItem.run(item.id, sale.order.id, item.product_id, item.quantity, item.unit_price_cents, item.subtotal_cents);
        for (const modifier of item.modifiers) {
          insertModifier.run(modifier.id, item.id, modifier.modifier_option_id, modifier.quantity, modifier.unit_price_cents, modifier.subtotal_cents);
        }
      }
      db.prepare('INSERT INTO payments (id, order_id, method, amount_cents, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(sale.payment.id, sale.order.id, sale.payment.method, sale.payment.amount_cents, sale.payment.created_at);
      const insertMovement = db.prepare(`INSERT INTO inventory_movements
        (id, device_id, inventory_item_id, type, quantity_scaled, reason, reference_id, created_at)
        VALUES (?, ?, ?, 'salida', ?, 'venta', ?, ?)`);
      for (const movement of sale.movements) {
        const changed = db.prepare(`UPDATE inventory_items SET quantity_scaled = quantity_scaled - ?, updated_at = ?
          WHERE id = ? AND quantity_scaled >= ?`)
          .run(movement.quantity_scaled, movement.created_at, movement.inventory_item_id, movement.quantity_scaled);
        if (changed.changes === 0) {
          const exists = db.prepare('SELECT id FROM inventory_items WHERE id = ?').get(movement.inventory_item_id);
          if (!exists) reject(400, 'La venta referencia un insumo inexistente.', 'INVENTORY_ITEM_NOT_FOUND');
          reject(409, 'El inventario del servidor no alcanza para confirmar la venta.', 'INSUFFICIENT_INVENTORY');
        }
        insertMovement.run(movement.id, sale.device_id, movement.inventory_item_id, movement.quantity_scaled, sale.order.id, movement.created_at);
      }

      const result = { ok: true, duplicate: false, operation_id: sale.operation_id, order_id: sale.order.id, received_at: timestamp };
      db.prepare('INSERT INTO sync_receipts (operation_id, device_id, received_at, result_json) VALUES (?, ?, ?, ?)')
        .run(sale.operation_id, sale.device_id, timestamp, JSON.stringify(result));
      return result;
    });

    response.status(200).json(transaction());
  });

  return router;
}

function validatePricesAndModifiers(db: AppDatabase, sale: Sale): number {
  let total = 0;
  const productGroups = db.prepare('SELECT id, required, min_select, max_select FROM modifier_groups WHERE product_id = ?');
  const optionPrice = db.prepare(`SELECT mo.price_cents, mo.active, mo.group_id, mg.product_id, mo.linked_product_id,
      linked.price_cents AS linked_price
    FROM modifier_options mo
    JOIN modifier_groups mg ON mg.id = mo.group_id
    LEFT JOIN products linked ON linked.id = mo.linked_product_id
    WHERE mo.id = ?`);
  const productPrice = db.prepare('SELECT price_cents, active FROM products WHERE id = ?');

  for (const item of sale.order.items) {
    const product = productPrice.get(item.product_id) as { price_cents: number; active: number } | undefined;
    if (!product?.active) reject(400, 'La venta contiene un producto no disponible.', 'INVALID_PRODUCT');
    if (product.price_cents !== item.unit_price_cents) reject(409, 'El precio del producto cambió; actualiza el catálogo y confirma el precio.', 'PRICE_CHANGED');

    let itemTotal = item.unit_price_cents * item.quantity;
    const selectedByGroup = new Map<string, number>();
    for (const modifier of item.modifiers) {
      const option = optionPrice.get(modifier.modifier_option_id) as {
        price_cents: number; active: number; group_id: string; product_id: string; linked_product_id: string | null; linked_price: number | null;
      } | undefined;
      if (!option?.active || option.product_id !== item.product_id) reject(400, 'La venta contiene una opción inválida para el producto.', 'INVALID_MODIFIER');
      const expectedPrice = option.linked_product_id ? option.linked_price : option.price_cents;
      if (expectedPrice === null || expectedPrice !== modifier.unit_price_cents) reject(409, 'El precio de una opción cambió.', 'PRICE_CHANGED');
      if (modifier.subtotal_cents !== modifier.unit_price_cents * modifier.quantity) reject(400, 'El subtotal de una opción no es válido.', 'SUBTOTAL_MISMATCH');
      selectedByGroup.set(option.group_id, (selectedByGroup.get(option.group_id) ?? 0) + 1);
      itemTotal += modifier.subtotal_cents * item.quantity;
    }

    for (const group of productGroups.all(item.product_id) as Array<{ id: string; required: number; min_select: number; max_select: number | null }>) {
      const count = selectedByGroup.get(group.id) ?? 0;
      if ((group.required && count === 0) || count < group.min_select || (group.max_select !== null && count > group.max_select)) {
        reject(400, 'La selección de ingredientes u opciones está incompleta.', 'INVALID_SELECTION');
      }
    }
    if (item.subtotal_cents !== itemTotal) reject(400, 'El subtotal del producto no es válido.', 'SUBTOTAL_MISMATCH');
    total += itemTotal;
  }
  return total;
}

function validateInventoryMovements(db: AppDatabase, sale: Sale): void {
  const expected = new Map<string, number>();
  const productRecipes = db.prepare('SELECT inventory_item_id, quantity_scaled FROM recipes WHERE product_id = ?');
  const modifierRecipes = db.prepare('SELECT inventory_item_id, quantity_scaled FROM recipes WHERE modifier_option_id = ?');
  const addRecipeQuantities = (rows: Array<{ inventory_item_id: string; quantity_scaled: number }>, multiplier: number): void => {
    for (const row of rows) expected.set(row.inventory_item_id, (expected.get(row.inventory_item_id) ?? 0) + row.quantity_scaled * multiplier);
  };

  for (const item of sale.order.items) {
    const baseRecipes = productRecipes.all(item.product_id) as Array<{ inventory_item_id: string; quantity_scaled: number }>;
    addRecipeQuantities(baseRecipes, item.quantity);
    let recipeCount = baseRecipes.length;
    for (const modifier of item.modifiers) {
      const optionRecipes = modifierRecipes.all(modifier.modifier_option_id) as Array<{ inventory_item_id: string; quantity_scaled: number }>;
      if (optionRecipes.length === 0) reject(400, 'Una opción seleccionada no tiene receta de inventario.', 'MISSING_RECIPE');
      recipeCount += optionRecipes.length;
      addRecipeQuantities(optionRecipes, item.quantity * modifier.quantity);
    }
    if (recipeCount === 0) reject(400, 'El producto no tiene receta de inventario configurada.', 'MISSING_RECIPE');
  }

  const supplied = new Map<string, number>();
  for (const movement of sale.movements) {
    if (supplied.has(movement.inventory_item_id)) reject(400, 'El paquete repite un insumo en sus movimientos.', 'DUPLICATE_MOVEMENT_ITEM');
    supplied.set(movement.inventory_item_id, movement.quantity_scaled);
  }
  if (expected.size !== supplied.size) reject(400, 'Los movimientos no coinciden con las recetas.', 'MOVEMENT_MISMATCH');
  for (const [inventoryItemId, quantity] of expected) {
    if (supplied.get(inventoryItemId) !== quantity) reject(400, 'Los movimientos no coinciden con las recetas.', 'MOVEMENT_MISMATCH');
  }
}
