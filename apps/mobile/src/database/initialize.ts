import type { SQLiteDatabase } from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { inventorySeed, modifierGroupSeed, productRecipeSeed, productSeed } from '../data/catalogSeed';
import { LOCAL_SCHEMA } from './schema';

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await db.execAsync(LOCAL_SCHEMA);
  const queueColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(sync_queue)');
  if (!queueColumns.some((column) => column.name === 'payload_json')) {
    await db.execAsync('ALTER TABLE sync_queue ADD COLUMN payload_json TEXT');
  }

  await db.withTransactionAsync(async () => {
    const timestamp = new Date().toISOString();
    for (const product of productSeed) {
      await db.runAsync(`INSERT OR IGNORE INTO products
        (id, name, category, variant_label, volume_ml, price_cents, active, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      product.id, product.name, product.category, product.variant, product.volume, product.price, timestamp);
    }
    for (const item of inventorySeed) {
      await db.runAsync(`INSERT OR IGNORE INTO inventory_items
        (id, name, unit, quantity_scaled, minimum_scaled, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      item.id, item.name, item.unit, item.quantity, item.minimum, timestamp);
    }
    for (const recipe of productRecipeSeed) {
      await db.runAsync(`INSERT OR IGNORE INTO recipes
        (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled)
        VALUES (?, ?, NULL, ?, ?)`,
      `recipe-${recipe.productId}-${recipe.inventoryId}`, recipe.productId, recipe.inventoryId, recipe.quantity);
    }
    for (const group of modifierGroupSeed) {
      await db.runAsync(`INSERT OR IGNORE INTO modifier_groups
        (id, product_id, name, selection_mode, required, min_select, max_select, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      group.id, group.productId, group.name, group.mode, Number(group.required), group.min, group.max, 0);
      for (const [index, option] of group.options.entries()) {
        await db.runAsync(`INSERT OR IGNORE INTO modifier_options
          (id, group_id, name, default_selected, sort_order) VALUES (?, ?, ?, ?, ?)`,
        option.id, group.id, option.name, Number(option.defaultSelected), index);
        await db.runAsync(`INSERT OR IGNORE INTO recipes
          (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled)
          VALUES (?, NULL, ?, ?, ?)`,
        `recipe-${option.id}`, option.id, option.inventoryId, option.quantity);
      }
    }
    await db.runAsync('INSERT OR IGNORE INTO device_config (key, value) VALUES (?, ?)', 'device_id', Crypto.randomUUID());
  });
}
