import type { SQLiteDatabase } from 'expo-sqlite';
import type { InventoryItem } from '../types/catalog';

export async function listInventory(db: SQLiteDatabase): Promise<InventoryItem[]> {
  return db.getAllAsync<InventoryItem>(`SELECT id, name, unit, quantity_scaled, minimum_scaled
    FROM inventory_items ORDER BY name`);
}

export async function countPendingOperations(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM sync_queue WHERE status IN ('pending', 'error')`);
  return row?.count ?? 0;
}
