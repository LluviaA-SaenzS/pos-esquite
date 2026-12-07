import { useFocusEffect } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useCallback, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { BottomNav } from '../components/BottomNav';
import { NetworkStatus } from '../components/NetworkStatus';
import { MessageDialog } from '../components/MessageDialog';
import { countPendingOperations, listInventory } from '../repositories/inventory';
import { syncPendingOperations } from '../services/sync';
import { imageForProduct } from '../data/productImages';
import { colors, spacing } from '../ui/theme';
import type { InventoryItem, Product } from '../types/catalog';

type ProductRow = Product & { active: number };
type Category = 'alimento' | 'bebida';

export default function CatalogScreen() {
  const db = useSQLiteContext();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [pending, setPending] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('alimento');
  const [price, setPrice] = useState('');
  const [variant, setVariant] = useState('');
  const [volume, setVolume] = useState('');
  const [inventoryId, setInventoryId] = useState('');
  const [recipeAmount, setRecipeAmount] = useState('');
  const [confirmingProduct, setConfirmingProduct] = useState<ProductRow | null>(null);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);

  const refresh = useCallback(async () => {
    const [rows, stock, queue] = await Promise.all([
      db.getAllAsync<ProductRow>(`SELECT id, name, category, variant_label, volume_ml, price_cents, active
        FROM products ORDER BY active DESC, category, name, volume_ml`),
      listInventory(db), countPendingOperations(db),
    ]);
    setProducts(rows);
    setInventory(stock);
    setPending(queue);
    if (!inventoryId && stock.length) setInventoryId(stock[0].id);
  }, [db, inventoryId]);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function clearForm(): void {
    setName(''); setCategory('alimento'); setPrice(''); setVariant(''); setVolume(''); setRecipeAmount('');
    if (inventory.length) setInventoryId(inventory[0].id);
  }

  async function addProduct(): Promise<void> {
    const cleanName = name.trim();
    const priceNumber = Number(price);
    const quantity = Number(recipeAmount);
    const volumeNumber = volume.trim() ? Number(volume) : null;
    if (!cleanName || !Number.isFinite(priceNumber) || priceNumber <= 0 || !Number.isInteger(priceNumber * 100)) {
      setDialog({ title: 'Revisa el producto', message: 'Escribe un nombre y un precio válido mayor a cero.' });
      return;
    }
    if (!inventoryId || !Number.isInteger(quantity) || quantity <= 0) {
      setDialog({ title: 'Falta la receta', message: 'Elige un insumo y una cantidad de consumo mayor a cero.' });
      return;
    }
    if (volumeNumber !== null && (!Number.isInteger(volumeNumber) || volumeNumber <= 0)) {
      setDialog({ title: 'Volumen no válido', message: 'Escribe el volumen en mililitros o deja el campo vacío.' });
      return;
    }
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();
    try {
      await db.withTransactionAsync(async () => {
        await db.runAsync(`INSERT INTO products (id, name, category, variant_label, volume_ml, price_cents, active, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 1, ?)`, id, cleanName, category, variant.trim() || null, volumeNumber,
        Math.round(priceNumber * 100), now);
        await db.runAsync(`INSERT INTO recipes (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled)
          VALUES (?, ?, NULL, ?, ?)`, Crypto.randomUUID(), id, inventoryId, quantity);
        const payload = JSON.stringify({
          id, name: cleanName, category, variant_label: variant.trim() || null,
          volume_ml: volumeNumber, price_cents: Math.round(priceNumber * 100),
          components: [{ inventory_item_id: inventoryId, quantity_scaled: quantity }],
        });
        await db.runAsync(`INSERT INTO sync_queue
          (id, entity_type, entity_id, operation, status, attempts, payload_json, created_at)
          VALUES (?, 'catalog_product', ?, 'create', 'pending', 0, ?, ?)`, Crypto.randomUUID(), id, payload, now);
      });
      setModalOpen(false);
      clearForm();
      await syncPendingOperations(db);
      await refresh();
    } catch {
      setDialog({ title: 'No se guardó el producto', message: 'Verifica el insumo seleccionado e inténtalo de nuevo.' });
    }
  }

  function toggleProduct(product: ProductRow): void {
    setConfirmingProduct(product);
  }

  async function updateProductState(product: ProductRow): Promise<void> {
    const next = product.active ? 0 : 1;
    try {
      const now = new Date().toISOString();
      const queueId = Crypto.randomUUID();
      await db.withTransactionAsync(async () => {
        await db.runAsync('UPDATE products SET active = ?, updated_at = ? WHERE id = ?', next, now, product.id);
        await db.runAsync(`INSERT INTO sync_queue
          (id, entity_type, entity_id, operation, status, attempts, payload_json, created_at)
          VALUES (?, 'catalog_product', ?, ?, 'pending', 0, ?, ?)`, queueId, product.id,
        `set_active:${queueId}`, JSON.stringify({ active: next }), now);
      });
      await syncPendingOperations(db);
      await refresh();
    } catch {
      setDialog({ title: 'No se pudo actualizar', message: 'Inténtalo de nuevo.' });
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.brand}>El Esquite de Otito</Text>
        <Text style={styles.title}>Catálogo</Text>
        <NetworkStatus pending={pending} />
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        <Pressable style={styles.addButton} onPress={() => { clearForm(); setModalOpen(true); }} accessibilityRole="button">
          <Text style={styles.addText}>＋ Agregar producto</Text>
        </Pressable>
        <Text style={styles.sectionTitle}>Productos del punto de venta</Text>
        {products.map((product) => (
          <View key={product.id} style={[styles.row, !product.active && styles.inactiveRow]}>
            <Image source={imageForProduct(product)} style={styles.thumbnail} resizeMode="contain" accessibilityLabel={product.name} />
            <View style={styles.copy}>
              <Text style={styles.name}>{product.name}</Text>
              <Text style={styles.detail}>{product.variant_label ? `${product.variant_label} · ` : ''}{product.category === 'bebida' ? 'Bebida' : 'Alimento'} · ${product.price_cents / 100}</Text>
            </View>
            <Pressable style={[styles.toggle, product.active ? styles.deactivate : styles.activate]} onPress={() => void toggleProduct(product)} accessibilityRole="button">
              <Text style={[styles.toggleText, product.active ? styles.deactivateText : styles.activateText]}>{product.active ? 'Quitar' : 'Activar'}</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <BottomNav current="catalog" />

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Nuevo producto</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Nombre</Text>
              <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Ej. Elote especial" placeholderTextColor={colors.muted} />
              <Text style={styles.fieldLabel}>Tipo</Text>
              <View style={styles.categoryRow}>
                {(['alimento', 'bebida'] as const).map((value) => (
                  <Pressable key={value} onPress={() => setCategory(value)} style={[styles.categoryButton, category === value && styles.categoryActive]}>
                    <Text style={[styles.categoryText, category === value && styles.categoryTextActive]}>{value === 'alimento' ? 'Alimento' : 'Bebida'}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Precio (MXN)</Text>
              <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" style={styles.input} placeholder="0.00" placeholderTextColor={colors.muted} />
              <View style={styles.inlineFields}>
                <View style={styles.inlineField}><Text style={styles.fieldLabel}>Variante (opcional)</Text><TextInput value={variant} onChangeText={setVariant} style={styles.input} placeholder="Chico" placeholderTextColor={colors.muted} /></View>
                <View style={styles.inlineField}><Text style={styles.fieldLabel}>Volumen ml</Text><TextInput value={volume} onChangeText={setVolume} keyboardType="number-pad" style={styles.input} placeholder="400" placeholderTextColor={colors.muted} /></View>
              </View>
              <Text style={styles.fieldLabel}>Insumo que consume</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stockChoices}>
                {inventory.map((item) => (
                  <Pressable key={item.id} onPress={() => setInventoryId(item.id)} style={[styles.stockChoice, inventoryId === item.id && styles.stockChoiceActive]}>
                    <Text style={[styles.stockChoiceText, inventoryId === item.id && styles.stockChoiceTextActive]}>{item.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={styles.fieldLabel}>Cantidad por unidad ({inventory.find((item) => item.id === inventoryId)?.unit ?? 'unidad'})</Text>
              <TextInput value={recipeAmount} onChangeText={setRecipeAmount} keyboardType="number-pad" style={styles.input} placeholder="1" placeholderTextColor={colors.muted} />
            </ScrollView>
            <View style={styles.actions}>
              <Pressable style={styles.cancelButton} onPress={() => setModalOpen(false)}><Text style={styles.cancelText}>Cancelar</Text></Pressable>
              <Pressable style={styles.saveButton} onPress={() => void addProduct()}><Text style={styles.saveText}>Guardar producto</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <MessageDialog
        visible={confirmingProduct !== null}
        title={confirmingProduct?.active ? 'Quitar del catálogo' : 'Activar producto'}
        message={confirmingProduct?.active
          ? `${confirmingProduct.name} dejará de aparecer en la venta. El historial se conserva.`
          : `${confirmingProduct?.name ?? 'El producto'} volverá a aparecer en la venta.`}
        confirmLabel={confirmingProduct?.active ? 'Quitar' : 'Activar'}
        cancelLabel="Cancelar"
        onCancel={() => setConfirmingProduct(null)}
        onConfirm={() => {
          if (confirmingProduct) void updateProductState(confirmingProduct);
          setConfirmingProduct(null);
        }}
      />
      <MessageDialog visible={dialog !== null} title={dialog?.title ?? ''} message={dialog?.message ?? ''} onConfirm={() => setDialog(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  brand: { color: colors.green, fontSize: 14, fontWeight: '700' },
  title: { color: colors.brown, fontSize: 25, fontWeight: '800', marginVertical: 5 },
  list: { padding: spacing.lg, paddingBottom: spacing.lg },
  addButton: { minHeight: 52, backgroundColor: colors.green, justifyContent: 'center', paddingHorizontal: 16, marginBottom: spacing.lg },
  addText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  sectionTitle: { color: colors.brown, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  row: { minHeight: 78, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.line, gap: 10 },
  thumbnail: { height: 58, width: 58, backgroundColor: '#F1E8D7' },
  inactiveRow: { opacity: 0.58 },
  copy: { flex: 1 },
  name: { color: colors.brown, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 12, marginTop: 3 },
  toggle: { minHeight: 40, minWidth: 76, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  deactivate: { borderColor: colors.terracotta },
  activate: { borderColor: colors.green },
  toggleText: { fontSize: 12, fontWeight: '700' },
  deactivateText: { color: colors.terracotta },
  activateText: { color: colors.green },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(48,43,37,0.4)' },
  modal: { maxHeight: '92%', padding: spacing.lg, backgroundColor: colors.cream },
  modalTitle: { color: colors.brown, fontSize: 22, fontWeight: '800', marginBottom: spacing.sm },
  fieldLabel: { color: colors.muted, fontSize: 13, marginTop: 12, marginBottom: 5 },
  input: { minHeight: 48, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, color: colors.brown, fontSize: 16 },
  categoryRow: { flexDirection: 'row', borderWidth: 1, borderColor: colors.line },
  categoryButton: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  categoryActive: { backgroundColor: colors.green },
  categoryText: { color: colors.brown, fontWeight: '600' },
  categoryTextActive: { color: colors.white },
  inlineFields: { flexDirection: 'row', gap: 10 },
  inlineField: { flex: 1 },
  stockChoices: { gap: 7 },
  stockChoice: { borderWidth: 1, borderColor: colors.line, paddingVertical: 9, paddingHorizontal: 11, backgroundColor: colors.white },
  stockChoiceActive: { borderColor: colors.green, backgroundColor: colors.green },
  stockChoiceText: { color: colors.brown, fontSize: 13 },
  stockChoiceTextActive: { color: colors.white },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md },
  cancelButton: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  cancelText: { color: colors.muted, fontWeight: '700' },
  saveButton: { minHeight: 48, backgroundColor: colors.green, paddingHorizontal: 16, justifyContent: 'center' },
  saveText: { color: colors.white, fontWeight: '700' },
});
