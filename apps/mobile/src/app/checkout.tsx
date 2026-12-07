import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { useOrder } from '../providers/OrderProvider';
import { SaleError, saveSale } from '../repositories/sales';
import { syncPendingOperations } from '../services/sync';
import { apiConfigured } from '../services/api';
import { MessageDialog } from '../components/MessageDialog';
import type { PaymentMethod } from '../types/order';
import { colors, spacing } from '../ui/theme';

function money(cents: number): string {
  return `$${(cents / 100).toFixed(0)}`;
}

export default function CheckoutScreen() {
  const db = useSQLiteContext();
  const { lines, removeLine, clearOrder } = useOrder();
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<{ orderId: string; total: number; syncMessage: string } | null>(null);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const total = useMemo(() => lines.reduce((sum, line) => sum +
    (line.product.price_cents + line.modifiers.reduce((modifierSum, option) => modifierSum + option.price_cents * option.quantity, 0)) * line.quantity, 0), [lines]);

  async function collectPayment(method: PaymentMethod): Promise<void> {
    if (saving || lines.length === 0) return;
    setSaving(true);
    try {
      const saved = await saveSale(db, lines, method);
      clearOrder();
      const sync = await syncPendingOperations(db);
      setReceipt({
        orderId: saved.orderId,
        total: saved.totalCents,
        syncMessage: !apiConfigured ? 'Guardada en este navegador para la demostración' :
          sync.synced > 0 ? 'Venta sincronizada' : 'Venta guardada en este dispositivo',
      });
    } catch (error) {
      const message = error instanceof SaleError ? error.message : 'No se pudo guardar el pedido. Inténtalo de nuevo.';
      setError({ title: 'No se pudo cobrar', message });
    } finally {
      setSaving(false);
    }
  }

  if (receipt) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.success}>
          <Text style={styles.successMark}>✓</Text>
          <Text style={styles.successTitle}>Venta registrada</Text>
          <Text style={styles.successTotal}>{money(receipt.total)}</Text>
          <Text style={styles.successCaption}>{receipt.syncMessage}</Text>
          <Text style={styles.receiptId}>Pedido {receipt.orderId.slice(0, 8).toUpperCase()}</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.replace('/')}>
            <Text style={styles.primaryButtonText}>Nuevo pedido</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <>
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton} accessibilityRole="button">
          <Text style={styles.backText}>‹  Volver</Text>
        </Pressable>
        <Text style={styles.title}>Revisar pedido</Text>
        <Text style={styles.subtitle}>Confirma lo que pidió el cliente</Text>
      </View>

      {lines.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Todavía no hay productos en el pedido.</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.replace('/')}>
            <Text style={styles.primaryButtonText}>Volver a la venta</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.list}>
            {lines.map((line) => (
              <View key={line.key} style={styles.line}>
                <View style={styles.lineCopy}>
                  <Text style={styles.productName}>{line.product.name}{line.product.variant_label ? ` · ${line.product.variant_label}` : ''}</Text>
                  {line.modifiers.length > 0 ? <Text style={styles.modifierText}>{line.modifiers.map((modifier) => modifier.name).join(' · ')}</Text> : null}
                </View>
                <Text style={styles.linePrice}>{money((line.product.price_cents + line.modifiers.reduce((sum, item) => sum + item.price_cents * item.quantity, 0)) * line.quantity)}</Text>
                <Pressable onPress={() => removeLine(line.key)} accessibilityLabel={`Quitar ${line.product.name}`} style={styles.removeButton}>
                  <Text style={styles.removeText}>×</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
          <View style={styles.paymentArea}>
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.total}>{money(total)}</Text></View>
            <Text style={styles.paymentPrompt}>¿Cómo pagó?</Text>
            <View style={styles.paymentButtons}>
              <Pressable disabled={saving} style={styles.cashButton} onPress={() => void collectPayment('efectivo')}>
                <Text style={styles.cashText}>{saving ? 'Guardando…' : 'Efectivo'}</Text>
              </Pressable>
              <Pressable disabled={saving} style={styles.cardButton} onPress={() => void collectPayment('tarjeta')}>
                <Text style={styles.cardText}>{saving ? 'Guardando…' : 'Tarjeta'}</Text>
              </Pressable>
            </View>
            <Text style={styles.paymentNote}>El cobro con tarjeta se realiza en la terminal externa.</Text>
          </View>
        </>
      )}
    </SafeAreaView>
    <MessageDialog
      visible={error !== null}
      title={error?.title ?? ''}
      message={error?.message ?? ''}
      onConfirm={() => setError(null)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomColor: colors.line, borderBottomWidth: 1 },
  backButton: { alignSelf: 'flex-start', minHeight: 34, justifyContent: 'center' },
  backText: { color: colors.green, fontSize: 15, fontWeight: '700' },
  title: { color: colors.brown, fontSize: 25, fontWeight: '800', marginTop: spacing.sm },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 70, borderBottomWidth: 1, borderBottomColor: colors.line, gap: spacing.sm },
  lineCopy: { flex: 1 },
  productName: { color: colors.brown, fontSize: 15, fontWeight: '700' },
  modifierText: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  linePrice: { color: colors.brown, fontWeight: '700', fontSize: 15 },
  removeButton: { height: 40, width: 34, justifyContent: 'center', alignItems: 'center' },
  removeText: { color: colors.terracotta, fontSize: 25, fontWeight: '500' },
  paymentArea: { backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line, padding: spacing.lg },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { color: colors.brown, fontSize: 18, fontWeight: '700' },
  total: { color: colors.green, fontSize: 30, fontWeight: '900' },
  paymentPrompt: { color: colors.brown, fontSize: 15, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.sm },
  paymentButtons: { flexDirection: 'row', gap: spacing.sm },
  cashButton: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
  cashText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  cardButton: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.green },
  cardText: { color: colors.green, fontSize: 16, fontWeight: '800' },
  paymentNote: { color: colors.muted, fontSize: 12, marginTop: spacing.sm },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  emptyText: { color: colors.muted, textAlign: 'center', fontSize: 16 },
  primaryButton: { minHeight: 50, paddingHorizontal: spacing.lg, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.green, marginTop: spacing.lg },
  primaryButtonText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  success: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  successMark: { width: 58, height: 58, textAlign: 'center', textAlignVertical: 'center', color: colors.white, backgroundColor: colors.green, fontSize: 35, fontWeight: '700', marginBottom: spacing.lg },
  successTitle: { color: colors.brown, fontSize: 24, fontWeight: '800' },
  successTotal: { color: colors.green, fontSize: 38, fontWeight: '900', marginTop: spacing.md },
  successCaption: { color: colors.muted, fontSize: 15, marginTop: spacing.sm },
  receiptId: { color: colors.muted, fontSize: 12, marginTop: spacing.md },
});
