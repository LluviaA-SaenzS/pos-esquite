import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { syncPendingOperations } from '../services/sync';

export function SyncOnReconnect() {
  const db = useSQLiteContext();
  useEffect(() => {
    let wasReachable = false;
    return NetInfo.addEventListener((state) => {
      const reachable = state.isConnected === true && state.isInternetReachable !== false;
      if (reachable && !wasReachable) void syncPendingOperations(db);
      wasReachable = reachable;
    });
  }, [db]);
  return null;
}
