import * as Crypto from 'expo-crypto';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CartLine, CartModifier } from '../types/order';
import type { Product } from '../types/catalog';

type OrderContextValue = {
  lines: CartLine[];
  itemCount: number;
  addLine: (product: Product, modifiers?: CartModifier[]) => void;
  removeLine: (key: string) => void;
  clearOrder: () => void;
};

const OrderContext = createContext<OrderContextValue | null>(null);

export function OrderProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const value = useMemo<OrderContextValue>(() => ({
    lines,
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    addLine: (product, modifiers = []) => setLines((current) => [
      ...current,
      { key: Crypto.randomUUID(), product, quantity: 1, modifiers },
    ]),
    removeLine: (key) => setLines((current) => current.filter((line) => line.key !== key)),
    clearOrder: () => setLines([]),
  }), [lines]);

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder(): OrderContextValue {
  const context = useContext(OrderContext);
  if (!context) throw new Error('useOrder requiere OrderProvider.');
  return context;
}
