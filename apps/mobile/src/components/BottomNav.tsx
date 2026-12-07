import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../ui/theme';

type RouteName = 'sale' | 'catalog' | 'inventory' | 'sync';

const tabs: { key: RouteName; label: string; path: '/' | '/catalog' | '/inventory' | '/sync' }[] = [
  { key: 'sale', label: 'Venta', path: '/' },
  { key: 'catalog', label: 'Catálogo', path: '/catalog' },
  { key: 'inventory', label: 'Inventario', path: '/inventory' },
  { key: 'sync', label: 'Conexión', path: '/sync' },
];

export function BottomNav({ current }: { current: RouteName }) {
  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const active = tab.key === current;
        return (
          <Pressable key={tab.key} onPress={() => router.replace(tab.path)} style={styles.tab} accessibilityRole="button">
            <Text style={[styles.label, active && styles.active]}>{tab.label}</Text>
            {active ? <View style={styles.indicator} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', backgroundColor: colors.white, borderTopColor: colors.line, borderTopWidth: 1, paddingBottom: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 54, paddingTop: 8 },
  label: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  active: { color: colors.green },
  indicator: { height: 3, width: 26, backgroundColor: colors.yellow, marginTop: 5 },
});
