import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { OrderProvider } from '../providers/OrderProvider';
import { initializeDatabase } from '../database/initialize';
import { SyncOnReconnect } from '../components/SyncOnReconnect';
import { colors } from '../ui/theme';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="esquite-otito.db" onInit={initializeDatabase}>
      <OrderProvider>
        <SyncOnReconnect />
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="inventory" />
          <Stack.Screen name="sync" />
          <Stack.Screen name="checkout" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </OrderProvider>
    </SQLiteProvider>
  );
}
