import type { ModifierOption, Product } from './catalog';

export type CartModifier = ModifierOption & { quantity: number };

export type CartLine = {
  key: string;
  product: Product;
  quantity: number;
  modifiers: CartModifier[];
};

export type PaymentMethod = 'efectivo' | 'tarjeta';
