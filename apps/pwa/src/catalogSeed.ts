export type ProductSeed = {
  id: string;
  name: string;
  category: 'alimento' | 'bebida';
  variant: string | null;
  volume: number | null;
  price: number;
};

export const productSeed: ProductSeed[] = [
  { id: 'product-elote-entero', name: 'Elote entero', category: 'alimento', variant: null, volume: null, price: 5200 },
  { id: 'product-elote-grande', name: 'Elote en vaso grande', category: 'alimento', variant: 'Grande', volume: 1000, price: 7800 },
  { id: 'product-elote-mediano', name: 'Elote en vaso mediano', category: 'alimento', variant: 'Mediano', volume: 500, price: 6700 },
  { id: 'product-elote-chico', name: 'Elote en vaso chico', category: 'alimento', variant: 'Chico', volume: 250, price: 5800 },
  { id: 'product-tostilocos', name: 'Tostilocos', category: 'alimento', variant: null, volume: null, price: 13000 },
];

for (const [slug, name] of [['cocacola', 'Coca-Cola'], ['sprite', 'Sprite'], ['manzanita', 'Manzanita'], ['fanta', 'Fanta']] as const) {
  productSeed.push(
    { id: `product-drink-${slug}-400`, name, category: 'bebida', variant: 'Chica', volume: 400, price: 2500 },
    { id: `product-drink-${slug}-600`, name, category: 'bebida', variant: 'Grande', volume: 600, price: 3800 },
  );
}

export type InventorySeed = { id: string; name: string; unit: string; quantity: number; minimum: number };

export const inventorySeed: InventorySeed[] = [
  { id: 'inventory-elote', name: 'Elote', unit: 'pieza', quantity: 40, minimum: 8 },
  { id: 'inventory-mayo', name: 'Mayonesa', unit: 'g', quantity: 3000, minimum: 500 },
  { id: 'inventory-chile', name: 'Chile en polvo', unit: 'g', quantity: 1200, minimum: 200 },
  { id: 'inventory-queso', name: 'Queso', unit: 'g', quantity: 2500, minimum: 400 },
  { id: 'inventory-crema', name: 'Crema', unit: 'ml', quantity: 2000, minimum: 300 },
  { id: 'inventory-limon', name: 'Limón', unit: 'pieza', quantity: 35, minimum: 8 },
  { id: 'inventory-cup-small', name: 'Vaso chico', unit: 'pieza', quantity: 40, minimum: 10 },
  { id: 'inventory-cup-medium', name: 'Vaso mediano', unit: 'pieza', quantity: 30, minimum: 8 },
  { id: 'inventory-cup-large', name: 'Vaso grande', unit: 'pieza', quantity: 20, minimum: 5 },
  { id: 'inventory-bag-doritos', name: 'Bolsa Doritos', unit: 'pieza', quantity: 10, minimum: 3 },
  { id: 'inventory-bag-tostitos', name: 'Bolsa Tostitos', unit: 'pieza', quantity: 18, minimum: 3 },
  { id: 'inventory-bag-takis', name: 'Bolsa Takis', unit: 'pieza', quantity: 8, minimum: 3 },
  { id: 'inventory-ramen', name: 'Ramen', unit: 'paquete', quantity: 25, minimum: 5 },
  { id: 'inventory-pepino', name: 'Pepino', unit: 'g', quantity: 12000, minimum: 3000 },
  { id: 'inventory-peanut', name: 'Cacahuate', unit: 'g', quantity: 1800, minimum: 300 },
  { id: 'inventory-chamoy', name: 'Chamoy', unit: 'ml', quantity: 1000, minimum: 250 },
  { id: 'inventory-clamato', name: 'Clamato', unit: 'ml', quantity: 1500, minimum: 300 },
  { id: 'inventory-cuerito', name: 'Cuerito', unit: 'g', quantity: 1200, minimum: 250 },
  { id: 'inventory-valentina', name: 'Salsa Valentina', unit: 'ml', quantity: 900, minimum: 200 },
  ...['cocacola', 'sprite', 'manzanita', 'fanta'].flatMap((flavor) => [
    { id: `inventory-drink-${flavor}-400`, name: `Bebida chica ${flavor}`, unit: 'pieza', quantity: 8, minimum: 2 },
    { id: `inventory-drink-${flavor}-600`, name: `Bebida grande ${flavor}`, unit: 'pieza', quantity: 5, minimum: 1 },
  ]),
];

type OptionSeed = { id: string; name: string; defaultSelected: boolean; inventoryId: string; quantity: number; price?: number };
type ModifierGroupSeed = { id: string; productId: string; name: string; mode: 'single' | 'multiple'; required: boolean; min: number; max: number | null; options: OptionSeed[] };

function ingredientOptions(productId: string, recipe: Record<string, number>): OptionSeed[] {
  return [
    { id: `option-${productId}-mayonesa`, name: 'Mayonesa', defaultSelected: true, inventoryId: 'inventory-mayo', quantity: recipe.mayonesa },
    { id: `option-${productId}-chile`, name: 'Chile en polvo', defaultSelected: true, inventoryId: 'inventory-chile', quantity: recipe.chile },
    { id: `option-${productId}-queso`, name: 'Queso', defaultSelected: true, inventoryId: 'inventory-queso', quantity: recipe.queso },
    { id: `option-${productId}-crema`, name: 'Crema', defaultSelected: true, inventoryId: 'inventory-crema', quantity: recipe.crema },
  ];
}

const elotePortions: Record<string, Record<string, number>> = {
  'product-elote-entero': { mayonesa: 20, chile: 3, queso: 25, crema: 20 },
  'product-elote-grande': { mayonesa: 35, chile: 5, queso: 45, crema: 40 },
  'product-elote-mediano': { mayonesa: 25, chile: 3, queso: 30, crema: 25 },
  'product-elote-chico': { mayonesa: 15, chile: 2, queso: 18, crema: 15 },
};

export const modifierGroupSeed: ModifierGroupSeed[] = Object.entries(elotePortions).map(([productId, recipe]) => ({
  id: `group-${productId}-ingredients`, productId, name: 'Ingredientes', mode: 'multiple', required: false, min: 0, max: null,
  options: ingredientOptions(productId, recipe),
}));

modifierGroupSeed.push(
  {
    id: 'group-tostilocos-bag', productId: 'product-tostilocos', name: 'Bolsa de papa', mode: 'single', required: true, min: 1, max: 1,
    options: [
      { id: 'option-bag-doritos', name: 'Doritos', defaultSelected: false, inventoryId: 'inventory-bag-doritos', quantity: 1 },
      { id: 'option-bag-tostitos', name: 'Tostitos', defaultSelected: false, inventoryId: 'inventory-bag-tostitos', quantity: 1 },
      { id: 'option-bag-takis', name: 'Takis', defaultSelected: false, inventoryId: 'inventory-bag-takis', quantity: 1 },
    ],
  },
  {
    id: 'group-tostilocos-ingredients', productId: 'product-tostilocos', name: 'Ingredientes', mode: 'multiple', required: false, min: 0, max: null,
    options: [
      { id: 'option-tostilocos-pepino', name: 'Pepino', defaultSelected: true, inventoryId: 'inventory-pepino', quantity: 50 },
      { id: 'option-tostilocos-clamato', name: 'Clamato', defaultSelected: true, inventoryId: 'inventory-clamato', quantity: 60 },
      { id: 'option-tostilocos-cuerito', name: 'Cuerito', defaultSelected: true, inventoryId: 'inventory-cuerito', quantity: 40 },
      { id: 'option-tostilocos-valentina', name: 'Salsa Valentina', defaultSelected: true, inventoryId: 'inventory-valentina', quantity: 10 },
      { id: 'option-tostilocos-limon', name: 'Limón', defaultSelected: true, inventoryId: 'inventory-limon', quantity: 1 },
      { id: 'option-tostilocos-elote', name: 'Elote', defaultSelected: false, inventoryId: 'inventory-elote', quantity: 1 },
      { id: 'option-tostilocos-ramen', name: 'Ramen', defaultSelected: false, inventoryId: 'inventory-ramen', quantity: 1 },
      { id: 'option-tostilocos-peanut', name: 'Cacahuate', defaultSelected: false, inventoryId: 'inventory-peanut', quantity: 20 },
      { id: 'option-tostilocos-chamoy', name: 'Chamoy', defaultSelected: false, inventoryId: 'inventory-chamoy', quantity: 20 },
    ],
  },
);

export const productRecipeSeed = [
  { productId: 'product-elote-entero', inventoryId: 'inventory-elote', quantity: 1 },
  { productId: 'product-elote-grande', inventoryId: 'inventory-elote', quantity: 2 },
  { productId: 'product-elote-grande', inventoryId: 'inventory-cup-large', quantity: 1 },
  { productId: 'product-elote-mediano', inventoryId: 'inventory-elote', quantity: 1 },
  { productId: 'product-elote-mediano', inventoryId: 'inventory-cup-medium', quantity: 1 },
  { productId: 'product-elote-chico', inventoryId: 'inventory-elote', quantity: 1 },
  { productId: 'product-elote-chico', inventoryId: 'inventory-cup-small', quantity: 1 },
  ...productSeed.filter((product) => product.category === 'bebida').map((product) => ({
    productId: product.id,
    inventoryId: `inventory-drink-${product.id.includes('cocacola') ? 'cocacola' : product.id.split('-')[2]}-${product.volume}`,
    quantity: 1,
  })),
];
