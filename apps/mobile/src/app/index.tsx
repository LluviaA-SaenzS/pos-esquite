import { useFocusEffect, router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { BottomNav } from '../components/BottomNav';
import { NetworkStatus } from '../components/NetworkStatus';
import { listModifierGroups, listProducts } from '../repositories/catalog';
import { countPendingOperations } from '../repositories/inventory';
import { useOrder } from '../providers/OrderProvider';
import { imageForProduct } from '../data/productImages';
import type { ModifierGroup, ModifierOption, Product } from '../types/catalog';
import type { CartModifier } from '../types/order';
import { colors, spacing } from '../ui/theme';

type Category = 'alimento' | 'bebida';
type Prompt = 'anotherFood' | 'beverages' | 'anotherDrink';

function money(cents: number): string {
  return `$${(cents / 100).toFixed(0)}`;
}

export default function SaleScreen() {
  const db = useSQLiteContext();
  const { lines, itemCount, addLine } = useOrder();
  const { width: windowWidth } = useWindowDimensions();
  const [products, setProducts] = useState<Product[]>([]);
  const [pending, setPending] = useState(0);
  const [category, setCategory] = useState<Category>('alimento');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [groups, setGroups] = useState<ModifierGroup[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [selectionError, setSelectionError] = useState('');

  const refresh = useCallback(async () => {
    const [catalog, queued] = await Promise.all([listProducts(db), countPendingOperations(db)]);
    setProducts(catalog);
    setPending(queued);
  }, [db]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const total = useMemo(() => lines.reduce((sum, line) => sum +
    (line.product.price_cents + line.modifiers.reduce((modifierSum, option) => modifierSum + option.price_cents * option.quantity, 0)) * line.quantity, 0), [lines]);
  const shownProducts = products.filter((product) => product.category === category);
  const productWidth = windowWidth >= 760 ? '31%' : '47%';

  async function chooseProduct(product: Product): Promise<void> {
    const productGroups = product.category === 'alimento' ? await listModifierGroups(db, product.id) : [];
    setActiveProduct(product);
    setGroups(productGroups);
    setSelectionError('');
    setSelected(Object.fromEntries(productGroups.flatMap((group) => group.options
      .filter((option) => option.default_selected === 1).map((option) => [option.id, true]))));
    setModalOpen(true);
  }

  function addSelectedProduct(): void {
    if (!activeProduct) return;
    for (const group of groups) {
      const count = group.options.filter((option) => selected[option.id]).length;
      if ((group.required && count === 0) || count < group.min_select || (group.max_select !== null && count > group.max_select)) {
        setSelectionError(`Selecciona ${group.name.toLowerCase()} para continuar.`);
        return;
      }
    }
    setSelectionError('');
    const modifiers: CartModifier[] = groups.flatMap((group) => group.options
      .filter((option) => selected[option.id]).map((option) => ({ ...option, quantity: 1 })));
    addLine(activeProduct, modifiers);
    const categoryAdded = activeProduct.category;
    setModalOpen(false);
    setActiveProduct(null);
    setPrompt(categoryAdded === 'alimento' ? 'anotherFood' : 'anotherDrink');
  }

  function answerPrompt(yes: boolean): void {
    if (prompt === 'anotherFood') {
      setPrompt(yes ? null : 'beverages');
      return;
    }
    setPrompt(null);
    if (yes) setCategory('bebida');
    else router.push('/checkout');
  }

  function closeProductSelection(): void {
    setModalOpen(false);
    setActiveProduct(null);
    setSelectionError('');
  }

  function toggleOption(group: ModifierGroup, option: ModifierOption): void {
    setSelected((current) => {
      if (group.selection_mode === 'single') {
        return { ...Object.fromEntries(group.options.map((item) => [item.id, false])), [option.id]: !current[option.id] };
      }
      return { ...current, [option.id]: !current[option.id] };
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Image source={require('../../assets/brand.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="El Esquite de Otito" />
          <View style={styles.network}><NetworkStatus pending={pending} /></View>
        </View>
        <Text style={styles.title}>¿Qué se te antoja?</Text>
        <Text style={styles.subtitle}>Elige algo para empezar el pedido</Text>
      </View>

      <View style={styles.categoryRow}>
        <Pressable onPress={() => setCategory('alimento')} style={[styles.category, category === 'alimento' && styles.categoryActive]}>
          <Text style={[styles.categoryText, category === 'alimento' && styles.categoryTextActive]}>Comida</Text>
        </Pressable>
        <Pressable onPress={() => setCategory('bebida')} style={[styles.category, category === 'bebida' && styles.categoryActive]}>
          <Text style={[styles.categoryText, category === 'bebida' && styles.categoryTextActive]}>Bebidas</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.productList}>
        <Text style={styles.sectionTitle}>{category === 'alimento' ? 'Hechos al momento' : 'Algo para tomar'}</Text>
        <View style={styles.productGrid}>
          {shownProducts.map((product) => (
            <Pressable key={product.id} onPress={() => void chooseProduct(product)} style={[styles.productButton, { width: productWidth }]} accessibilityRole="button">
              <View style={styles.productImageFrame}>
                <Image source={imageForProduct(product)} style={styles.productImage} resizeMode="contain" accessibilityLabel={product.name} />
              </View>
              <View style={styles.productCopy}>
                <Text style={styles.productName}>{product.name}</Text>
                {product.variant_label ? <Text style={styles.productDetail}>{product.variant_label} · {product.volume_ml} ml</Text> : null}
                <View style={styles.productBottom}>
                  <Text style={styles.productPrice}>{money(product.price_cents)}</Text>
                  <View style={styles.chooseBadge}><Text style={styles.chooseBadgeText}>Elegir</Text></View>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
        {category === 'bebida' ? (
          <Pressable onPress={() => router.push('/checkout')} style={styles.doneDrinks}>
            <Text style={styles.doneDrinksText}>Terminar bebidas</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {itemCount > 0 ? (
        <View style={styles.orderBar}>
          <View style={styles.orderLabel}>
            <Text style={styles.orderCount}>Pedido · {itemCount} artículo{itemCount === 1 ? '' : 's'}</Text>
            <Text style={styles.orderTotal}>{money(total)}</Text>
          </View>
          <Pressable style={styles.reviewButton} onPress={() => router.push('/checkout')} accessibilityRole="button">
            <Text style={styles.reviewText}>Revisar y cobrar</Text>
          </Pressable>
        </View>
      ) : null}
      <BottomNav current="sale" />

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={closeProductSelection}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalPanel}>
            <View style={styles.modalHandle} />
            <Pressable style={styles.backLink} onPress={closeProductSelection} accessibilityRole="button">
              <Text style={styles.backLinkText}>‹ Volver al menú</Text>
            </Pressable>
            <View style={styles.productDetailHeader}>
              {activeProduct ? <Image source={imageForProduct(activeProduct)} style={styles.modalImage} resizeMode="contain" accessibilityLabel={activeProduct.name} /> : null}
              <View style={styles.modalProductCopy}>
                <Text style={styles.modalTitle}>{activeProduct?.name}</Text>
                {activeProduct?.variant_label ? <Text style={styles.productDetail}>{activeProduct.variant_label} · {activeProduct.volume_ml} ml</Text> : null}
                <Text style={styles.modalPrice}>{money(activeProduct?.price_cents ?? 0)}</Text>
              </View>
            </View>
            <ScrollView style={styles.optionsScroll}>
              {groups.map((group) => (
                <View key={group.id} style={styles.optionGroup}>
                  <View style={styles.groupHeading}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    <Text style={styles.groupHint}>{group.required ? 'Elige uno' : 'Personaliza'}</Text>
                  </View>
                  {group.options.map((option) => {
                    const checked = Boolean(selected[option.id]);
                    return (
                      <Pressable key={option.id} style={styles.optionRow} onPress={() => toggleOption(group, option)} accessibilityRole="checkbox" accessibilityState={{ checked }}>
                        <View style={[styles.check, checked && styles.checked]}>{checked ? <Text style={styles.checkmark}>✓</Text> : null}</View>
                        <Text style={styles.optionName}>{option.name}</Text>
                        {option.price_cents > 0 ? <Text style={styles.optionPrice}>+{money(option.price_cents)}</Text> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
            {selectionError ? <Text style={styles.selectionError}>{selectionError}</Text> : null}
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelButton} onPress={closeProductSelection} accessibilityRole="button">
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.addButton} onPress={addSelectedProduct} accessibilityRole="button">
                <Text style={styles.addButtonText}>Agregar al pedido</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={prompt !== null} animationType="fade" transparent onRequestClose={() => setPrompt(null)}>
        <View style={styles.promptBackdrop}>
          <View style={styles.promptPanel}>
            <Text style={styles.promptEyebrow}>EL ESQUITE DE OTITO</Text>
            <Text style={styles.promptTitle}>
              {prompt === 'anotherFood' ? '¿Agregamos otro alimento?' : prompt === 'beverages' ? '¿Gusta agregar una bebida?' : '¿Otra bebida?'}
            </Text>
            <Text style={styles.promptCopy}>Puedes volver al menú cuando quieras.</Text>
            <Pressable style={styles.promptYes} onPress={() => answerPrompt(true)} accessibilityRole="button">
              <Text style={styles.promptYesText}>{prompt === 'beverages' ? 'Sí, ver bebidas' : 'Sí, agregar otro'}</Text>
            </Pressable>
            <Pressable style={styles.promptNo} onPress={() => answerPrompt(false)} accessibilityRole="button">
              <Text style={styles.promptNoText}>{prompt === 'anotherFood' ? 'No, terminar comida' : 'No, revisar pedido'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  header: { width: '100%', maxWidth: 940, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
  headerTop: { minHeight: 78, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logo: { width: 142, height: 86 },
  title: { color: colors.brown, fontSize: 29, fontWeight: '900', marginTop: spacing.xs },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 3 },
  network: { minWidth: 180, alignItems: 'flex-end' },
  categoryRow: { width: '100%', maxWidth: 940, alignSelf: 'center', flexDirection: 'row', paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.line },
  category: { paddingVertical: 13, paddingHorizontal: 16, marginRight: 8, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  categoryActive: { borderBottomColor: colors.terracotta },
  categoryText: { color: colors.muted, fontWeight: '700', fontSize: 15 },
  categoryTextActive: { color: colors.green },
  productList: { width: '100%', maxWidth: 940, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  sectionTitle: { color: colors.brown, fontWeight: '800', fontSize: 19, marginBottom: spacing.md },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 12 },
  productButton: { minHeight: 244, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, marginBottom: 2, overflow: 'hidden' },
  productImageFrame: { height: 148, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1E8D7' },
  productImage: { width: '100%', height: '100%' },
  productCopy: { flex: 1, justifyContent: 'space-between', paddingVertical: 11, paddingHorizontal: 12 },
  productName: { color: colors.brown, fontSize: 15, lineHeight: 19, fontWeight: '800' },
  productDetail: { color: colors.muted, fontSize: 12, marginTop: 3 },
  productBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  productPrice: { color: colors.green, fontSize: 18, fontWeight: '900' },
  chooseBadge: { paddingVertical: 5, paddingHorizontal: 9, backgroundColor: colors.paleYellow },
  chooseBadgeText: { color: colors.brown, fontSize: 11, fontWeight: '800' },
  doneDrinks: { minHeight: 48, borderColor: colors.green, borderWidth: 1, justifyContent: 'center', alignItems: 'center', marginTop: spacing.lg },
  doneDrinksText: { color: colors.green, fontWeight: '700', fontSize: 15 },
  orderBar: { width: '100%', maxWidth: 940, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line, padding: spacing.md, gap: spacing.md },
  orderLabel: { flex: 1 },
  orderCount: { color: colors.muted, fontSize: 12 },
  orderTotal: { color: colors.brown, fontSize: 21, fontWeight: '800', marginTop: 2 },
  reviewButton: { minHeight: 50, paddingHorizontal: 17, justifyContent: 'center', backgroundColor: colors.green },
  reviewText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(48,43,37,0.46)' },
  modalPanel: { width: '100%', maxWidth: 620, maxHeight: '92%', paddingTop: 9, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, backgroundColor: colors.cream },
  modalHandle: { height: 4, width: 38, backgroundColor: colors.line, alignSelf: 'center', marginBottom: spacing.sm },
  backLink: { alignSelf: 'flex-start', minHeight: 38, justifyContent: 'center', marginBottom: spacing.xs },
  backLinkText: { color: colors.green, fontSize: 14, fontWeight: '800' },
  productDetailHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.line },
  modalImage: { width: 100, height: 94, backgroundColor: '#F1E8D7' },
  modalProductCopy: { flex: 1 },
  modalTitle: { color: colors.brown, fontSize: 21, fontWeight: '900' },
  modalPrice: { color: colors.green, fontSize: 19, fontWeight: '900', marginTop: 5 },
  optionsScroll: { flexShrink: 1, marginTop: spacing.sm },
  optionGroup: { paddingTop: spacing.sm, paddingBottom: spacing.sm, borderTopColor: colors.line, borderTopWidth: 1 },
  groupHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: 7 },
  groupName: { color: colors.brown, fontSize: 16, fontWeight: '700' },
  groupHint: { color: colors.muted, fontSize: 12 },
  optionRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  check: { width: 22, height: 22, borderWidth: 1, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.green, borderColor: colors.green },
  checkmark: { color: colors.white, fontWeight: '800', fontSize: 14 },
  optionName: { color: colors.brown, fontSize: 15, flex: 1 },
  optionPrice: { color: colors.green, fontSize: 14, fontWeight: '700' },
  selectionError: { color: colors.danger, fontSize: 13, fontWeight: '700', marginTop: 8 },
  modalActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md },
  cancelButton: { minHeight: 52, minWidth: 104, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  cancelText: { color: colors.brown, fontSize: 14, fontWeight: '800' },
  addButton: { flex: 1, minHeight: 52, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  addButtonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  promptBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(48,43,37,0.52)' },
  promptPanel: { width: '100%', maxWidth: 420, padding: spacing.lg, backgroundColor: colors.cream },
  promptEyebrow: { color: colors.terracotta, fontSize: 11, fontWeight: '900', letterSpacing: 1.1 },
  promptTitle: { color: colors.brown, fontSize: 23, lineHeight: 29, fontWeight: '900', marginTop: spacing.sm },
  promptCopy: { color: colors.muted, fontSize: 14, marginTop: 5, marginBottom: spacing.md },
  promptYes: { minHeight: 50, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.green },
  promptYesText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  promptNo: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 5 },
  promptNoText: { color: colors.brown, fontWeight: '700', fontSize: 14 },
});
