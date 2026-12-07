import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { BottomNav } from '../components/BottomNav';
import { NetworkStatus } from '../components/NetworkStatus';
import { MessageDialog } from '../components/MessageDialog';
import { countPendingOperations, listInventory } from '../repositories/inventory';
import { recordInventoryAdjustment, SaleError } from '../repositories/sales';
import type { InventoryItem } from '../types/catalog';
import { colors, spacing } from '../ui/theme';

export default function InventoryScreen() {
  const db = useSQLiteContext();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [pending, setPending] = useState(0);
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null);
  const [kind, setKind] = useState<'entrada' | 'salida'>('entrada');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);

  const refresh = useCallback(async () => {
    const [inventory, queue] = await Promise.all([listInventory(db), countPendingOperations(db)]);
    setItems(inventory);
    setPending(queue);
  }, [db]);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  async function saveAdjustment(): Promise<void> {
    if (!adjusting || saving) return;
    const parsed = Number.parseInt(amount, 10);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setDialog({ title: 'Cantidad no válida', message: 'Escribe una cantidad entera mayor a cero.' });
      return;
    }
    setSaving(true);
    try {
      await recordInventoryAdjustment(db, adjusting.id, kind, parsed);
      setAdjusting(null);
      setAmount('');
      await refresh();
    } catch (error) {
      setDialog({ title: 'No se guardó el ajuste', message: error instanceof SaleError ? error.message : 'Inténtalo de nuevo.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.brand}>El Esquite de Otito</Text>
        <Text style={styles.title}>Inventario</Text>
        <NetworkStatus pending={pending} />
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {items.map((item) => {
          const low = item.quantity_scaled < item.minimum_scaled;
          return (
            <View key={item.id} style={styles.row}>
              <View style={styles.itemCopy}>
                <Text style={styles.itemName}>{item.name}</Text>
                {low ? <Text style={styles.lowLabel}>Existencia baja · mínimo {item.minimum_scaled} {item.unit}</Text> : null}
              </View>
              <Text style={[styles.quantity, low && styles.lowQuantity]}>{item.quantity_scaled} <Text style={styles.unit}>{item.unit}</Text></Text>
              <Pressable style={styles.adjustButton} onPress={() => { setAdjusting(item); setKind('entrada'); setAmount(''); }} accessibilityRole="button">
                <Text style={styles.adjustText}>Ajustar</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      <BottomNav current="inventory" />

      <Modal visible={adjusting !== null} animationType="slide" transparent onRequestClose={() => setAdjusting(null)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Ajustar existencias</Text>
            <Text style={styles.modalItem}>{adjusting?.name}</Text>
            <View style={styles.kindRow}>
              <Pressable onPress={() => setKind('entrada')} style={[styles.kindButton, kind === 'entrada' && styles.kindActive]}>
                <Text style={[styles.kindText, kind === 'entrada' && styles.kindTextActive]}>Entrada</Text>
              </Pressable>
              <Pressable onPress={() => setKind('salida')} style={[styles.kindButton, kind === 'salida' && styles.kindActive]}>
                <Text style={[styles.kindText, kind === 'salida' && styles.kindTextActive]}>Salida</Text>
              </Pressable>
            </View>
            <Text style={styles.fieldLabel}>Cantidad ({adjusting?.unit})</Text>
            <TextInput value={amount} onChangeText={setAmount} keyboardType="number-pad" style={styles.input} placeholder="0" placeholderTextColor={colors.muted} />
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelButton} onPress={() => setAdjusting(null)}><Text style={styles.cancelText}>Cancelar</Text></Pressable>
              <Pressable style={styles.saveButton} disabled={saving} onPress={() => void saveAdjustment()}><Text style={styles.saveText}>{saving ? 'Guardando…' : 'Guardar'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <MessageDialog visible={dialog !== null} title={dialog?.title ?? ''} message={dialog?.message ?? ''} onConfirm={() => setDialog(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  brand: { color: colors.green, fontSize: 14, fontWeight: '700' },
  title: { color: colors.brown, fontSize: 25, fontWeight: '800', marginVertical: 5 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  row: { minHeight: 67, flexDirection: 'row', alignItems: 'center', borderBottomColor: colors.line, borderBottomWidth: 1, gap: 8 },
  itemCopy: { flex: 1 },
  itemName: { color: colors.brown, fontSize: 15, fontWeight: '600' },
  lowLabel: { color: colors.terracotta, fontSize: 11, marginTop: 3 },
  quantity: { color: colors.green, fontSize: 16, fontWeight: '800', minWidth: 65, textAlign: 'right' },
  lowQuantity: { color: colors.danger },
  unit: { color: colors.muted, fontWeight: '500', fontSize: 12 },
  adjustButton: { minHeight: 42, minWidth: 66, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line, marginLeft: 4 },
  adjustText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(48,43,37,0.35)' },
  modal: { padding: spacing.lg, backgroundColor: colors.cream },
  modalTitle: { color: colors.brown, fontSize: 21, fontWeight: '800' },
  modalItem: { color: colors.green, fontSize: 16, fontWeight: '700', marginTop: 5 },
  kindRow: { flexDirection: 'row', marginTop: spacing.lg, borderWidth: 1, borderColor: colors.line },
  kindButton: { flex: 1, minHeight: 45, alignItems: 'center', justifyContent: 'center' },
  kindActive: { backgroundColor: colors.green },
  kindText: { color: colors.brown, fontWeight: '700' },
  kindTextActive: { color: colors.white },
  fieldLabel: { color: colors.muted, fontSize: 13, marginTop: spacing.md, marginBottom: 5 },
  input: { minHeight: 50, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, fontSize: 18, color: colors.brown },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.lg },
  cancelButton: { minHeight: 48, minWidth: 95, justifyContent: 'center', alignItems: 'center' },
  cancelText: { color: colors.muted, fontWeight: '700' },
  saveButton: { minHeight: 48, minWidth: 110, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.green },
  saveText: { color: colors.white, fontWeight: '700' },
});
