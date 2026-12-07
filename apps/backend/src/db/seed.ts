import type Database from 'better-sqlite3';

type SeedProduct = {
  id: string;
  name: string;
  category: string;
  variant?: string;
  volume?: number;
  price: number;
};

const now = new Date().toISOString();

const products: SeedProduct[] = [
  { id: 'product-elote-entero', name: 'Elote entero', category: 'alimento', price: 5200 },
  { id: 'product-elote-grande', name: 'Elote en vaso grande', category: 'alimento', variant: 'Grande', volume: 1000, price: 7800 },
  { id: 'product-elote-mediano', name: 'Elote en vaso mediano', category: 'alimento', variant: 'Mediano', volume: 500, price: 6700 },
  { id: 'product-elote-chico', name: 'Elote en vaso chico', category: 'alimento', variant: 'Chico', volume: 250, price: 5800 },
  { id: 'product-tostilocos', name: 'Tostilocos', category: 'alimento', price: 13000 },
];

for (const flavor of ['Coca-Cola', 'Sprite', 'Manzanita', 'Fanta']) {
  products.push(
    { id: `product-drink-${flavor.toLowerCase().replaceAll('-', '')}-400`, name: flavor, category: 'bebida', variant: 'Chica', volume: 400, price: 2500 },
    { id: `product-drink-${flavor.toLowerCase().replaceAll('-', '')}-600`, name: flavor, category: 'bebida', variant: 'Grande', volume: 600, price: 3800 },
  );
}

const inventory = [
  ['inventory-elote', 'Elote', 'pieza', 40, 8],
  ['inventory-mayo', 'Mayonesa', 'g', 3000, 500],
  ['inventory-chile', 'Chile en polvo', 'g', 1200, 200],
  ['inventory-queso', 'Queso', 'g', 2500, 400],
  ['inventory-crema', 'Crema', 'ml', 2000, 300],
  ['inventory-limon', 'Limón', 'pieza', 35, 8],
  ['inventory-cup-small', 'Vaso chico', 'pieza', 40, 10],
  ['inventory-cup-medium', 'Vaso mediano', 'pieza', 30, 8],
  ['inventory-cup-large', 'Vaso grande', 'pieza', 20, 5],
  ['inventory-bag-doritos', 'Bolsa Doritos', 'pieza', 10, 3],
  ['inventory-bag-tostitos', 'Bolsa Tostitos', 'pieza', 18, 3],
  ['inventory-bag-takis', 'Bolsa Takis', 'pieza', 8, 3],
  ['inventory-ramen', 'Ramen', 'paquete', 25, 5],
  ['inventory-pepino', 'Pepino', 'g', 12000, 3000],
  ['inventory-peanut', 'Cacahuate', 'g', 1800, 300],
  ['inventory-chamoy', 'Chamoy', 'ml', 1000, 250],
  ['inventory-clamato', 'Clamato', 'ml', 1500, 300],
  ['inventory-cuerito', 'Cuerito', 'g', 1200, 250],
  ['inventory-valentina', 'Salsa Valentina', 'ml', 900, 200],
  ...['cocacola', 'sprite', 'manzanita', 'fanta'].flatMap((flavor) => [
    [`inventory-drink-${flavor}-400`, `Bebida chica ${flavor}`, 'pieza', 8, 2],
    [`inventory-drink-${flavor}-600`, `Bebida grande ${flavor}`, 'pieza', 5, 1],
  ]),
] as const;

type OptionSeed = { id: string; name: string; defaultSelected: boolean; inventoryId?: string; consumption?: number };

function addGroup(db: Database.Database, productId: string, groupId: string, name: string, mode: 'single' | 'multiple', required: boolean, options: OptionSeed[], min: number, max: number | null): void {
  const ensureGroup = db.prepare(`
    INSERT OR IGNORE INTO modifier_groups (id, product_id, name, selection_mode, required, min_select, max_select, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const ensureOption = db.prepare(`
    INSERT OR IGNORE INTO modifier_options (id, group_id, name, default_selected, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `);
  const ensureRecipe = db.prepare(`
    INSERT OR IGNORE INTO recipes (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled)
    VALUES (?, ?, ?, ?, ?)
  `);
  ensureGroup.run(groupId, productId, name, mode, Number(required), min, max, 0);
  options.forEach((option, index) => {
    ensureOption.run(option.id, groupId, option.name, Number(option.defaultSelected), index);
    if (option.inventoryId && option.consumption) {
      ensureRecipe.run(`recipe-${option.id}`, null, option.id, option.inventoryId, option.consumption);
    }
  });
}

export function seedDatabase(db: Database.Database): void {
  const insertProduct = db.prepare(`
    INSERT OR IGNORE INTO products (id, name, category, variant_label, volume_ml, price_cents, active, updated_at)
    VALUES (@id, @name, @category, @variant, @volume, @price, 1, @updatedAt)
  `);
  const insertInventory = db.prepare(`
    INSERT OR IGNORE INTO inventory_items (id, name, unit, quantity_scaled, minimum_scaled, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertRecipe = db.prepare(`
    INSERT OR IGNORE INTO recipes (id, product_id, modifier_option_id, inventory_item_id, quantity_scaled)
    VALUES (?, ?, NULL, ?, ?)
  `);

  const seed = db.transaction(() => {
    products.forEach((product) => insertProduct.run({
      id: product.id,
      name: product.name,
      category: product.category,
      variant: product.variant ?? null,
      volume: product.volume ?? null,
      price: product.price,
      updatedAt: now,
    }));
    inventory.forEach((item) => insertInventory.run(...item, now));

    const productRecipes: Array<[string, string, number]> = [
      ['product-elote-entero', 'inventory-elote', 1],
      ['product-elote-grande', 'inventory-elote', 2],
      ['product-elote-grande', 'inventory-cup-large', 1],
      ['product-elote-mediano', 'inventory-elote', 1],
      ['product-elote-mediano', 'inventory-cup-medium', 1],
      ['product-elote-chico', 'inventory-elote', 1],
      ['product-elote-chico', 'inventory-cup-small', 1],
    ];
    productRecipes.forEach(([productId, inventoryId, quantity]) => insertRecipe.run(`recipe-${productId}-${inventoryId}`, productId, inventoryId, quantity));

    for (const product of products.filter((entry) => entry.category === 'bebida')) {
      const flavorSlug = product.name.toLowerCase().replaceAll('-', '');
      const size = product.volume;
      if (size) insertRecipe.run(`recipe-${product.id}-stock`, product.id, `inventory-drink-${flavorSlug}-${size}`, 1);
    }

    const ingredientDefinitions = [
      ['mayonesa', 'Mayonesa', 'inventory-mayo', 20],
      ['chile', 'Chile en polvo', 'inventory-chile', 3],
      ['queso', 'Queso', 'inventory-queso', 25],
      ['crema', 'Crema', 'inventory-crema', 20],
    ] as const;
    const cupAdjustments: Record<string, Record<string, number>> = {
      'product-elote-grande': { mayonesa: 35, chile: 5, queso: 45, crema: 40 },
      'product-elote-mediano': { mayonesa: 25, chile: 3, queso: 30, crema: 25 },
      'product-elote-chico': { mayonesa: 15, chile: 2, queso: 18, crema: 15 },
    };
    for (const product of products.filter((entry) => entry.id.startsWith('product-elote-'))) {
      const groupId = `group-${product.id}-ingredients`;
      const options = ingredientDefinitions.map(([slug, name, inventoryId, defaultAmount]) => ({
        id: `option-${product.id}-${slug}`,
        name,
        defaultSelected: true,
        inventoryId,
        consumption: cupAdjustments[product.id]?.[slug] ?? defaultAmount,
      }));
      addGroup(db, product.id, groupId, 'Ingredientes', 'multiple', false, options, 0, null);
    }

    const tostilocosId = 'product-tostilocos';
    addGroup(db, tostilocosId, 'group-tostilocos-bag', 'Bolsa de papa', 'single', true, [
      { id: 'option-bag-doritos', name: 'Doritos', defaultSelected: false, inventoryId: 'inventory-bag-doritos', consumption: 1 },
      { id: 'option-bag-tostitos', name: 'Tostitos', defaultSelected: false, inventoryId: 'inventory-bag-tostitos', consumption: 1 },
      { id: 'option-bag-takis', name: 'Takis', defaultSelected: false, inventoryId: 'inventory-bag-takis', consumption: 1 },
    ], 1, 1);
    addGroup(db, tostilocosId, 'group-tostilocos-ingredients', 'Ingredientes', 'multiple', false, [
      { id: 'option-tostilocos-pepino', name: 'Pepino', defaultSelected: true, inventoryId: 'inventory-pepino', consumption: 1 },
      { id: 'option-tostilocos-clamato', name: 'Clamato', defaultSelected: true, inventoryId: 'inventory-clamato', consumption: 60 },
      { id: 'option-tostilocos-cuerito', name: 'Cuerito', defaultSelected: true, inventoryId: 'inventory-cuerito', consumption: 40 },
      { id: 'option-tostilocos-valentina', name: 'Salsa Valentina', defaultSelected: true, inventoryId: 'inventory-valentina', consumption: 10 },
      { id: 'option-tostilocos-limon', name: 'Limón', defaultSelected: true, inventoryId: 'inventory-limon', consumption: 1 },
      { id: 'option-tostilocos-elote', name: 'Elote', defaultSelected: false, inventoryId: 'inventory-elote', consumption: 1 },
      { id: 'option-tostilocos-ramen', name: 'Ramen', defaultSelected: false, inventoryId: 'inventory-ramen', consumption: 1 },
      { id: 'option-tostilocos-peanut', name: 'Cacahuate', defaultSelected: false, inventoryId: 'inventory-peanut', consumption: 20 },
      { id: 'option-tostilocos-chamoy', name: 'Chamoy', defaultSelected: false, inventoryId: 'inventory-chamoy', consumption: 20 },
    ], 0, null);
  });
  seed();
}
