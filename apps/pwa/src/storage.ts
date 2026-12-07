import { inventorySeed, modifierGroupSeed, productRecipeSeed, productSeed, type ProductSeed, type InventorySeed } from './catalogSeed';

export type Product = ProductSeed & { active: boolean };
export type Stock = InventorySeed;
export type CartItem = { key: string; productId: string; optionIds: string[] };
export type SoldLine = { name: string; variant: string | null; price: number; options: string[] };
export type Order = { id: string; at: string; total: number; method: 'efectivo' | 'tarjeta'; lines: SoldLine[] };
export type Movement = { id: string; at: string; item: string; amount: number; type: 'entrada' | 'salida'; reason: string };
export type Recipe = { productId: string; inventoryId: string; quantity: number };
export type Store = { products: Product[]; inventory: Stock[]; recipes: Recipe[]; orders: Order[]; movements: Movement[] };
const KEY = 'esquite-otito-pwa-store-v1';

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function loadStore(): Store {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as Store;
  } catch { /* Use the demo seed if browser storage is unavailable or corrupt. */ }
  return {
    products: productSeed.map((product) => ({ ...product, active: true })),
    inventory: inventorySeed.map((item) => ({ ...item })),
    recipes: productRecipeSeed.map((recipe) => ({ ...recipe })),
    orders: [], movements: [],
  };
}

export function saveStore(store: Store): void {
  localStorage.setItem(KEY, JSON.stringify(store));
}

export const modifierGroups = modifierGroupSeed;
export const productRecipes = productRecipeSeed;
