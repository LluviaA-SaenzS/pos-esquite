import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../ui/theme';

export function useNetworkState(): NetInfoState | null {
  const [state, setState] = useState<NetInfoState | null>(null);
  useEffect(() => NetInfo.addEventListener(setState), []);
  return state;
}

export function NetworkStatus({ pending }: { pending: number }) {
  const state = useNetworkState();
  const reachable = state?.isConnected === true && state.isInternetReachable !== false;
  return (
    <View style={styles.row}>
      <View style={[styles.dot, reachable ? styles.online : styles.offline]} />
      <Text style={styles.text}>{reachable ? 'Con conexión' : 'Sin conexión'}</Text>
      {pending > 0 ? <Text style={styles.pending}>{pending} pendiente{pending === 1 ? '' : 's'}</Text> : <Text style={styles.pending}>Todo al día</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 30 },
  dot: { height: 9, width: 9, borderRadius: 5 },
  online: { backgroundColor: colors.green },
  offline: { backgroundColor: colors.terracotta },
  text: { color: colors.brown, fontSize: 13, fontWeight: '600' },
  pending: { color: colors.muted, fontSize: 13, marginLeft: 'auto' },
});
