export type Product = {
  id: string;
  name: string;
  category: 'alimento' | 'bebida';
  variant_label: string | null;
  volume_ml: number | null;
  price_cents: number;
};

export type ModifierOption = {
  id: string;
  group_id: string;
  name: string;
  price_cents: number;
  default_selected: number;
  active: number;
};

export type ModifierGroup = {
  id: string;
  product_id: string;
  name: string;
  selection_mode: 'single' | 'multiple';
  required: number;
  min_select: number;
  max_select: number | null;
  options: ModifierOption[];
};

export type InventoryItem = {
  id: string;
  name: string;
  unit: string;
  quantity_scaled: number;
  minimum_scaled: number;
};
