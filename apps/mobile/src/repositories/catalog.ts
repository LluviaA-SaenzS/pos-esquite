import type { SQLiteDatabase } from 'expo-sqlite';
import type { ModifierGroup, ModifierOption, Product } from '../types/catalog';

export async function listProducts(db: SQLiteDatabase): Promise<Product[]> {
  return db.getAllAsync<Product>(`SELECT id, name, category, variant_label, volume_ml, price_cents
    FROM products WHERE active = 1 ORDER BY category, name, volume_ml`);
}

export async function listModifierGroups(db: SQLiteDatabase, productId: string): Promise<ModifierGroup[]> {
  const groups = await db.getAllAsync<Omit<ModifierGroup, 'options'>>(
    `SELECT id, product_id, name, selection_mode, required, min_select, max_select
     FROM modifier_groups WHERE product_id = ? ORDER BY sort_order`, productId);
  const optionsByGroup = new Map<string, ModifierOption[]>();
  const options = await db.getAllAsync<ModifierOption>(`SELECT mo.id, mo.group_id, mo.name, mo.price_cents,
    mo.default_selected, mo.active FROM modifier_options mo
    JOIN modifier_groups mg ON mg.id = mo.group_id
    WHERE mg.product_id = ? AND mo.active = 1 ORDER BY mo.group_id, mo.sort_order`, productId);
  for (const option of options) {
    const list = optionsByGroup.get(option.group_id) ?? [];
    list.push(option);
    optionsByGroup.set(option.group_id, list);
  }
  return groups.map((group) => ({ ...group, options: optionsByGroup.get(group.id) ?? [] }));
}
