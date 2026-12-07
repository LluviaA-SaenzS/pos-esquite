import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { CartLine, PaymentMethod } from '../types/order';

type Recipe = { inventory_item_id: string; quantity_scaled: number };

export class SaleError extends Error {
  constructor(message: string, public readonly code: 'INSUFFICIENT_INVENTORY' | 'INVALID_SELECTION' | 'CONFIGURATION') {
    super(message);
    this.name = 'SaleError';
  }
}

export type SavedSale = { orderId: string; totalCents: number };

export async function saveSale(db: SQLiteDatabase, lines: CartLine[], paymentMethod: PaymentMethod): Promise<SavedSale> {
  if (lines.length === 0) throw new SaleError('Agrega un producto antes de cobrar.', 'INVALID_SELECTION');
  const orderId = Crypto.randomUUID();
  const createdAt = new Date().toISOString();
  let totalCents = 0;

  await db.withTransactionAsync(async () => {
    const device = await db.getFirstAsync<{ value: string }>('SELECT value FROM device_config WHERE key = ?', 'device_id');
    if (!device) throw new SaleError('No se encontró la identidad de este dispositivo.', 'CONFIGURATION');
    await db.runAsync('INSERT OR IGNORE INTO devices (id, created_at) VALUES (?, ?)', device.value, createdAt);

    const consumption = new Map<string, number>();
    const preparedLines: { line: CartLine; lineTotal: number }[] = [];
    for (const line of lines) {
      const product = await db.getFirstAsync<{ price_cents: number; active: number }>(
        'SELECT price_cents, active FROM products WHERE id = ?', line.product.id);
      if (!product?.active) throw new SaleError('Este producto ya no está disponible.', 'INVALID_SELECTION');
      if (product.price_cents !== line.product.price_cents) throw new SaleError('El precio cambió. Vuelve a elegir el producto.', 'INVALID_SELECTION');

      const groups = await db.getAllAsync<{ id: string; required: number; min_select: number; max_select: number | null }>(
        'SELECT id, required, min_select, max_select FROM modifier_groups WHERE product_id = ?', line.product.id);
      const selectedByGroup = new Map<string, number>();
      let lineTotal = product.price_cents * line.quantity;
      let recipeCount = 0;
      for (const modifier of line.modifiers) {
        const option = await db.getFirstAsync<{ group_id: string; price_cents: number; active: number; product_id: string }>(
          `SELECT mo.group_id, mo.price_cents, mo.active, mg.product_id FROM modifier_options mo
           JOIN modifier_groups mg ON mg.id = mo.group_id WHERE mo.id = ?`, modifier.id);
        if (!option?.active || option.product_id !== line.product.id || option.price_cents !== modifier.price_cents) {
          throw new SaleError('Una opción de este producto dejó de estar disponible.', 'INVALID_SELECTION');
        }
        selectedByGroup.set(option.group_id, (selectedByGroup.get(option.group_id) ?? 0) + 1);
        lineTotal += modifier.price_cents * modifier.quantity * line.quantity;
        const recipes = await db.getAllAsync<Recipe>(
          'SELECT inventory_item_id, quantity_scaled FROM recipes WHERE modifier_option_id = ?', modifier.id);
        recipeCount += recipes.length;
        addConsumption(consumption, recipes, modifier.quantity * line.quantity);
      }
      for (const group of groups) {
        const selected = selectedByGroup.get(group.id) ?? 0;
        if ((group.required && selected === 0) || selected < group.min_select || (group.max_select !== null && selected > group.max_select)) {
          throw new SaleError('Completa las opciones obligatorias del producto.', 'INVALID_SELECTION');
        }
      }

      const recipes = await db.getAllAsync<Recipe>(
        'SELECT inventory_item_id, quantity_scaled FROM recipes WHERE product_id = ?', line.product.id);
      recipeCount += recipes.length;
      addConsumption(consumption, recipes, line.quantity);
      if (recipeCount === 0) {
        throw new SaleError('Este producto no tiene una receta de inventario.', 'CONFIGURATION');
      }
      preparedLines.push({ line, lineTotal });
      totalCents += lineTotal;
    }

    for (const [inventoryId, quantity] of consumption) {
      const stock = await db.getFirstAsync<{ quantity_scaled: number; name: string; unit: string }>(
        'SELECT quantity_scaled, name, unit FROM inventory_items WHERE id = ?', inventoryId);
      if (!stock) throw new SaleError('Una receta hace referencia a un insumo inexistente.', 'CONFIGURATION');
      if (stock.quantity_scaled < quantity) {
        throw new SaleError(`No hay suficiente ${stock.name} para completar este pedido.`, 'INSUFFICIENT_INVENTORY');
      }
    }

    await db.runAsync('INSERT INTO orders (id, device_id, created_at, total_cents) VALUES (?, ?, ?, ?)',
      orderId, device.value, createdAt, totalCents);
    for (const { line, lineTotal } of preparedLines) {
      const orderItemId = Crypto.randomUUID();
      await db.runAsync(`INSERT INTO order_items
        (id, order_id, product_id, quantity, unit_price_cents, subtotal_cents) VALUES (?, ?, ?, ?, ?, ?)`,
      orderItemId, orderId, line.product.id, line.quantity, line.product.price_cents, lineTotal);
      for (const modifier of line.modifiers) {
        const modifierSubtotal = modifier.price_cents * modifier.quantity;
        await db.runAsync(`INSERT INTO order_item_modifiers
          (id, order_item_id, modifier_option_id, quantity, unit_price_cents, subtotal_cents)
          VALUES (?, ?, ?, ?, ?, ?)`,
        Crypto.randomUUID(), orderItemId, modifier.id, modifier.quantity, modifier.price_cents, modifierSubtotal);
      }
    }
    await db.runAsync(`INSERT INTO payments (id, order_id, method, amount_cents, created_at)
      VALUES (?, ?, ?, ?, ?)`, Crypto.randomUUID(), orderId, paymentMethod, totalCents, createdAt);

    for (const [inventoryId, quantity] of consumption) {
      const movementId = Crypto.randomUUID();
      const updated = await db.runAsync(`UPDATE inventory_items SET quantity_scaled = quantity_scaled - ?, updated_at = ?
        WHERE id = ? AND quantity_scaled >= ?`, quantity, createdAt, inventoryId, quantity);
      if (updated.changes === 0) throw new SaleError('El inventario cambió. Revisa las existencias e inténtalo de nuevo.', 'INSUFFICIENT_INVENTORY');
      await db.runAsync(`INSERT INTO inventory_movements
        (id, device_id, inventory_item_id, type, quantity_scaled, reason, reference_id, created_at)
        VALUES (?, ?, ?, 'salida', ?, 'venta', ?, ?)`, movementId, device.value, inventoryId, quantity, orderId, createdAt);
    }
    await db.runAsync(`INSERT INTO sync_queue
      (id, entity_type, entity_id, operation, status, attempts, created_at)
      VALUES (?, 'sale', ?, 'create', 'pending', 0, ?)`, Crypto.randomUUID(), orderId, createdAt);
  });

  return { orderId, totalCents };
}

export async function recordInventoryAdjustment(db: SQLiteDatabase, inventoryId: string, type: 'entrada' | 'salida', amount: number): Promise<void> {
  if (!Number.isInteger(amount) || amount <= 0) throw new SaleError('Indica una cantidad mayor a cero.', 'INVALID_SELECTION');
  const createdAt = new Date().toISOString();
  const movementId = Crypto.randomUUID();

  await db.withTransactionAsync(async () => {
    const device = await db.getFirstAsync<{ value: string }>('SELECT value FROM device_config WHERE key = ?', 'device_id');
    if (!device) throw new SaleError('No se encontró la identidad de este dispositivo.', 'CONFIGURATION');
    const delta = type === 'entrada' ? amount : -amount;
    const update = await db.runAsync(`UPDATE inventory_items SET quantity_scaled = quantity_scaled + ?, updated_at = ?
      WHERE id = ? AND quantity_scaled + ? >= 0`, delta, createdAt, inventoryId, delta);
    if (update.changes === 0) throw new SaleError('No hay existencias suficientes para esa salida.', 'INSUFFICIENT_INVENTORY');
    await db.runAsync('INSERT OR IGNORE INTO devices (id, created_at) VALUES (?, ?)', device.value, createdAt);
    await db.runAsync(`INSERT INTO inventory_movements
      (id, device_id, inventory_item_id, type, quantity_scaled, reason, reference_id, created_at)
      VALUES (?, ?, ?, ?, ?, 'ajuste', NULL, ?)`, movementId, device.value, inventoryId, type, amount, createdAt);
    await db.runAsync(`INSERT INTO sync_queue
      (id, entity_type, entity_id, operation, status, attempts, created_at)
      VALUES (?, 'inventory_movement', ?, 'create', 'pending', 0, ?)`, Crypto.randomUUID(), movementId, createdAt);
  });
}

function addConsumption(map: Map<string, number>, recipes: Recipe[], multiplier: number): void {
  for (const recipe of recipes) {
    map.set(recipe.inventory_item_id, (map.get(recipe.inventory_item_id) ?? 0) + recipe.quantity_scaled * multiplier);
  }
}

export async function calculateCartTotal(db: SQLiteDatabase, lines: CartLine[]): Promise<number> {
  let total = 0;
  for (const line of lines) {
    const current = await db.getFirstAsync<{ price_cents: number }>('SELECT price_cents FROM products WHERE id = ?', line.product.id);
    total += (current?.price_cents ?? line.product.price_cents) * line.quantity;
    total += line.modifiers.reduce((sum, option) => sum + option.price_cents * option.quantity * line.quantity, 0);
  }
  return total;
}

export type OrderHeader = { id: string; device_id: string; created_at: string; total_cents: number };
export type OrderLine = { id: string; product_id: string; quantity: number; unit_price_cents: number; subtotal_cents: number };
type SavedModifier = { id: string; modifier_option_id: string; quantity: number; unit_price_cents: number; subtotal_cents: number };
type SavedOrderLine = OrderLine & { modifiers: SavedModifier[] };

export async function getSavedOrder(db: SQLiteDatabase, orderId: string): Promise<{
  order: OrderHeader & { items: SavedOrderLine[] };
  payment: { id: string; order_id: string; method: PaymentMethod; amount_cents: number; created_at: string };
  movements: { id: string; inventory_item_id: string; type: 'salida'; quantity_scaled: number; reason: 'venta'; created_at: string }[];
}> {
  const header = await db.getFirstAsync<OrderHeader>('SELECT id, device_id, created_at, total_cents FROM orders WHERE id = ?', orderId);
  const payment = await db.getFirstAsync<{ id: string; order_id: string; method: PaymentMethod; amount_cents: number; created_at: string }>(
    'SELECT id, order_id, method, amount_cents, created_at FROM payments WHERE order_id = ?', orderId);
  if (!header || !payment) throw new SaleError('No se encontró la venta local para sincronizar.', 'CONFIGURATION');
  const lines = await db.getAllAsync<OrderLine>('SELECT id, product_id, quantity, unit_price_cents, subtotal_cents FROM order_items WHERE order_id = ?', orderId);
  const getModifiers = async (orderItemId: string): Promise<SavedModifier[]> => db.getAllAsync<SavedModifier>(
    'SELECT id, modifier_option_id, quantity, unit_price_cents, subtotal_cents FROM order_item_modifiers WHERE order_item_id = ?', orderItemId);
  const items = await Promise.all(lines.map(async (line) => ({ ...line, modifiers: await getModifiers(line.id) })));
  const movements = await db.getAllAsync<{ id: string; inventory_item_id: string; type: 'salida'; quantity_scaled: number; reason: 'venta'; created_at: string }>(
    `SELECT id, inventory_item_id, type, quantity_scaled, reason, created_at
     FROM inventory_movements WHERE reference_id = ? AND reason = 'venta'`, orderId);
  return { order: { ...header, items }, payment, movements };
}
