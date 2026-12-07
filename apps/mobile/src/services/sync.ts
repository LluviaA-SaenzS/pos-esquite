import NetInfo from '@react-native-community/netinfo';
import type { SQLiteDatabase } from 'expo-sqlite';
import { api, apiConfigured } from './api';
import { getSavedOrder } from '../repositories/sales';

type QueueRow = {
  id: string;
  entity_type: 'sale' | 'inventory_movement' | 'catalog_product';
  entity_id: string;
  operation: string;
  payload_json: string | null;
  attempts: number;
};
type SyncAcknowledgement = { ok?: boolean; operation_id?: string; movement_id?: string };
type ProductPayload = {
  id: string; name: string; category: string; variant_label: string | null;
  volume_ml: number | null; price_cents: number;
  components: { inventory_item_id: string; quantity_scaled: number }[];
};

let activeSync: Promise<{ synced: number; failed: number }> | null = null;

export function syncPendingOperations(db: SQLiteDatabase): Promise<{ synced: number; failed: number }> {
  if (activeSync) return activeSync;
  activeSync = performSync(db).finally(() => { activeSync = null; });
  return activeSync;
}

async function performSync(db: SQLiteDatabase): Promise<{ synced: number; failed: number }> {
  if (!apiConfigured) return { synced: 0, failed: 0 };
  const network = await NetInfo.fetch();
  if (network.isConnected !== true || network.isInternetReachable === false) return { synced: 0, failed: 0 };

  try {
    const health = await api.get<{ status: string }>('/health');
    if (health.data.status !== 'ok') return { synced: 0, failed: 1 };
  } catch {
    return { synced: 0, failed: 1 };
  }

  await db.runAsync("UPDATE sync_queue SET status = 'pending' WHERE status = 'syncing'");
  const pending = await db.getAllAsync<QueueRow>(`SELECT id, entity_type, entity_id, operation, payload_json, attempts FROM sync_queue
    WHERE status IN ('pending', 'error') ORDER BY created_at, rowid`);
  let synced = 0;
  let failed = 0;
  const blockedCatalogProducts = new Set<string>();
  for (const operation of pending) {
    if (operation.entity_type === 'catalog_product' && blockedCatalogProducts.has(operation.entity_id)) continue;
    await db.runAsync('UPDATE sync_queue SET status = ?, last_error = NULL WHERE id = ?', 'syncing', operation.id);
    try {
      if (operation.entity_type === 'sale') await syncSale(db, operation.entity_id);
      else if (operation.entity_type === 'inventory_movement') await syncInventoryMovement(db, operation.entity_id);
      else await syncCatalogProduct(operation);
      await db.runAsync('UPDATE sync_queue SET status = ?, last_error = NULL WHERE id = ?', 'synced', operation.id);
      synced += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo sincronizar la operación.';
      await db.runAsync(`UPDATE sync_queue SET status = 'error', attempts = attempts + 1, last_error = ? WHERE id = ?`, message, operation.id);
      if (operation.entity_type === 'catalog_product') blockedCatalogProducts.add(operation.entity_id);
      failed += 1;
    }
  }
  return { synced, failed };
}

async function syncCatalogProduct(operation: QueueRow): Promise<void> {
  if (!operation.payload_json) throw new Error('Faltan los datos del cambio de catálogo.');
  const payload = JSON.parse(operation.payload_json) as ProductPayload | { active: number };
  if (operation.operation === 'create') {
    const product = payload as ProductPayload;
    const response = await api.post<{ id: string }>('/catalog/products', {
      id: product.id, name: product.name, category: product.category,
      variant_label: product.variant_label, volume_ml: product.volume_ml, price_cents: product.price_cents,
    });
    if (response.data.id !== product.id) throw new Error('El servidor no confirmó el producto.');
    await api.put(`/catalog/products/${encodeURIComponent(product.id)}/recetas`, { components: product.components });
    return;
  }
  if (operation.operation.startsWith('set_active:')) {
    const active = (payload as { active: number }).active;
    const response = await api.patch<{ id: string; active: number }>(
      `/catalog/products/${encodeURIComponent(operation.entity_id)}`, { active });
    if (response.data.id !== operation.entity_id || response.data.active !== active) {
      throw new Error('El servidor no confirmó el estado del producto.');
    }
    return;
  }
  throw new Error('El tipo de cambio de catálogo no es compatible.');
}

async function syncSale(db: SQLiteDatabase, orderId: string): Promise<void> {
  const device = await db.getFirstAsync<{ value: string }>('SELECT value FROM device_config WHERE key = ?', 'device_id');
  if (!device) throw new Error('No se encontró la identidad del dispositivo.');
  const sale = await getSavedOrder(db, orderId);
  const response = await api.post<SyncAcknowledgement>('/sync/ventas', {
    operation_id: orderId,
    device_id: device.value,
    order: sale.order,
    payment: sale.payment,
    movements: sale.movements,
  });
  if (response.data.ok !== true || response.data.operation_id !== orderId) throw new Error('El servidor no confirmó la venta.');
}

async function syncInventoryMovement(db: SQLiteDatabase, movementId: string): Promise<void> {
  const device = await db.getFirstAsync<{ value: string }>('SELECT value FROM device_config WHERE key = ?', 'device_id');
  const movement = await db.getFirstAsync<{
    id: string; inventory_item_id: string; type: 'entrada' | 'salida'; quantity_scaled: number; reason: string; created_at: string;
  }>(`SELECT id, inventory_item_id, type, quantity_scaled, reason, created_at
    FROM inventory_movements WHERE id = ?`, movementId);
  if (!device || !movement) throw new Error('No se encontró el movimiento local.');
  const response = await api.post<SyncAcknowledgement>('/inventario/movimientos', { ...movement, device_id: device.value });
  if (response.data.ok !== true || response.data.movement_id !== movementId) throw new Error('El servidor no confirmó el movimiento.');
}

export async function getQueueSummary(db: SQLiteDatabase): Promise<{ pending: number; failed: number; synced: number }> {
  const rows = await db.getAllAsync<{ status: string; count: number }>(
    'SELECT status, COUNT(*) AS count FROM sync_queue GROUP BY status');
  return {
    pending: rows.find((row) => row.status === 'pending' || row.status === 'syncing')?.count ?? 0,
    failed: rows.find((row) => row.status === 'error')?.count ?? 0,
    synced: rows.find((row) => row.status === 'synced')?.count ?? 0,
  };
}
