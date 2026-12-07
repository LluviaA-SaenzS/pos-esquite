import NetInfo from '@react-native-community/netinfo';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { BottomNav } from '../components/BottomNav';
import { NetworkStatus } from '../components/NetworkStatus';
import { countPendingOperations } from '../repositories/inventory';
import { getQueueSummary, syncPendingOperations } from '../services/sync';
import { apiConfigured } from '../services/api';
import { colors, spacing } from '../ui/theme';

type QueueItem = { id: string; entity_type: string; entity_id: string; status: string; attempts: number; last_error: string | null; created_at: string };

const statusLabel: Record<string, string> = { pending: 'Pendiente', syncing: 'Enviando', error: 'Error', synced: 'Sincronizado' };

export default function SyncScreen() {
  const db = useSQLiteContext();
  const [pending, setPending] = useState(0);
  const [counts, setCounts] = useState({ pending: 0, failed: 0, synced: 0 });
  const [operations, setOperations] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    const [pendingCount, summary, queue] = await Promise.all([
      countPendingOperations(db), getQueueSummary(db), db.getAllAsync<QueueItem>(
        'SELECT id, entity_type, entity_id, status, attempts, last_error, created_at FROM sync_queue ORDER BY created_at DESC LIMIT 30'),
    ]);
    setPending(pendingCount);
    setCounts(summary);
    setOperations(queue);
  }, [db]);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  async function retry(): Promise<void> {
    if (busy) return;
    setBusy(true);
    if (!apiConfigured) {
      setMessage('Modo demostración: los movimientos permanecen guardados en este navegador.');
      setBusy(false);
      return;
    }
    setMessage('Revisando conexión…');
    const network = await NetInfo.fetch();
    if (network.isConnected !== true || network.isInternetReachable === false) {
      setMessage('No hay conexión a internet. Las operaciones siguen guardadas aquí.');
      setBusy(false);
      return;
    }
    const result = await syncPendingOperations(db);
    setMessage(result.synced > 0 ? `${result.synced} operación${result.synced === 1 ? '' : 'es'} sincronizada${result.synced === 1 ? '' : 's'}.` :
      result.failed > 0 ? 'El servidor no confirmó la sincronización. Las operaciones siguen pendientes.' : 'No hay operaciones pendientes.');
    await refresh();
    setBusy(false);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.brand}>El Esquite de Otito</Text>
        <Text style={styles.title}>Conexión y sincronización</Text>
        <NetworkStatus pending={pending} />
      </View>
      <View style={styles.summary}>
        <View style={styles.count}><Text style={styles.countValue}>{counts.pending}</Text><Text style={styles.countLabel}>Pendientes</Text></View>
        <View style={styles.count}><Text style={[styles.countValue, styles.failed]}>{counts.failed}</Text><Text style={styles.countLabel}>Con error</Text></View>
        <View style={styles.count}><Text style={[styles.countValue, styles.complete]}>{counts.synced}</Text><Text style={styles.countLabel}>Enviadas</Text></View>
      </View>
      <Pressable style={styles.retryButton} onPress={() => void retry()} disabled={busy}>
        <Text style={styles.retryText}>{busy ? 'Sincronizando…' : 'Sincronizar ahora'}</Text>
      </Pressable>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Text style={styles.sectionTitle}>Actividad reciente</Text>
      <ScrollView contentContainerStyle={styles.list}>
        {operations.length === 0 ? <Text style={styles.empty}>Las ventas y movimientos aparecerán aquí.</Text> : null}
        {operations.map((operation) => (
          <View key={operation.id} style={styles.operation}>
            <View style={styles.operationCopy}>
              <Text style={styles.operationTitle}>
                {operation.entity_type === 'sale' ? 'Venta' : operation.entity_type === 'catalog_product' ? 'Cambio de catálogo' : 'Movimiento de inventario'}
              </Text>
              <Text style={styles.operationId}>{operation.entity_id.slice(0, 8).toUpperCase()} · {new Date(operation.created_at).toLocaleString('es-MX')}</Text>
              {operation.last_error ? <Text style={styles.errorText}>{operation.last_error}</Text> : null}
            </View>
            <Text style={[styles.operationStatus, operation.status === 'error' && styles.failed]}>{statusLabel[operation.status] ?? operation.status}</Text>
          </View>
        ))}
      </ScrollView>
      <BottomNav current="sync" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  brand: { color: colors.green, fontSize: 14, fontWeight: '700' },
  title: { color: colors.brown, fontSize: 23, fontWeight: '800', marginVertical: 7 },
  summary: { flexDirection: 'row', padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.line },
  count: { flex: 1, alignItems: 'center' },
  countValue: { color: colors.brown, fontWeight: '900', fontSize: 25 },
  countLabel: { color: colors.muted, fontSize: 12, marginTop: 3 },
  failed: { color: colors.danger },
  complete: { color: colors.green },
  retryButton: { marginHorizontal: spacing.lg, marginTop: spacing.md, minHeight: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
  retryText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  message: { color: colors.muted, fontSize: 13, marginHorizontal: spacing.lg, marginTop: spacing.sm },
  sectionTitle: { color: colors.brown, fontSize: 16, fontWeight: '700', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  operation: { flexDirection: 'row', alignItems: 'center', minHeight: 62, borderBottomWidth: 1, borderBottomColor: colors.line, gap: spacing.sm },
  operationCopy: { flex: 1 },
  operationTitle: { color: colors.brown, fontSize: 14, fontWeight: '700' },
  operationId: { color: colors.muted, fontSize: 11, marginTop: 3 },
  operationStatus: { color: colors.green, fontSize: 12, fontWeight: '700' },
  errorText: { color: colors.danger, fontSize: 11, marginTop: 4 },
  empty: { color: colors.muted, fontSize: 14, paddingVertical: spacing.lg },
});
