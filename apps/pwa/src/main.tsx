import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadStore, saveStore, modifierGroups, newId, type Store, type Product, type CartItem, type Order, type Stock } from './storage';
import './style.css';

type Tab = 'venta' | 'inventario' | 'catalogo' | 'ventas';
const assetById: Record<string, string> = {
  'product-elote-entero': '/products/elote-entero.webp',
  'product-elote-grande': '/products/vaso-grande.webp',
  'product-elote-mediano': '/products/vaso-mediano.png',
  'product-elote-chico': '/products/vaso-chico.jpg',
  'product-tostilocos': '/products/tostitos.png',
};
const imageFor = (product: Product) => product.category === 'bebida' ? '/products/coca-cola.webp' : assetById[product.id] ?? '/products/tostitos.png';
const money = (cents: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(cents / 100);
const optionGroupsFor = (productId: string) => modifierGroups.filter((group) => group.productId === productId);

function App() {
  const [store, setStore] = useState<Store>(loadStore);
  const [tab, setTab] = useState<Tab>('venta');
  const [category, setCategory] = useState<'alimento' | 'bebida'>('alimento');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [question, setQuestion] = useState<'food' | 'drinks' | 'drink' | null>(null);
  const [notice, setNotice] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [paymentDone, setPaymentDone] = useState<Order | null>(null);
  const [adjusting, setAdjusting] = useState<Stock | null>(null);
  const [productForm, setProductForm] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => { saveStore(store); }, [store]);
  useEffect(() => {
    const capture = (event: Event) => { event.preventDefault(); setInstallPrompt(event as BeforeInstallPromptEvent); };
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  const activeProduct = store.products.find((product) => product.id === editing?.id) ?? editing;
  const priceOf = (line: CartItem) => (store.products.find((p) => p.id === line.productId)?.price ?? 0) + selectedLineOptions(line).reduce((sum, option) => sum + (option.price ?? 0), 0);
  function selectedLineOptions(line: CartItem) {
    return optionGroupsFor(line.productId).flatMap((group) => group.options.filter((option) => line.optionIds.includes(option.id)));
  }
  const total = cart.reduce((sum, line) => sum + priceOf(line), 0);
  const products = store.products.filter((product) => product.active && product.category === category);

  function startProduct(product: Product) {
    const groups = optionGroupsFor(product.id);
    setEditing(product);
    setSelected(groups.flatMap((group) => group.options.filter((option) => option.defaultSelected).map((option) => option.id)));
    setNotice('');
  }
  function addToCart() {
    if (!activeProduct) return;
    const groups = optionGroupsFor(activeProduct.id);
    const invalid = groups.find((group) => {
      const count = group.options.filter((option) => selected.includes(option.id)).length;
      return (group.required && count < 1) || count < group.min || (group.max !== null && count > group.max);
    });
    if (invalid) { setNotice(`Elige ${invalid.name.toLowerCase()} para continuar.`); return; }
    const addedCategory = activeProduct.category;
    setCart((current) => [...current, { key: newId(), productId: activeProduct.id, optionIds: selected }]);
    setEditing(null);
    setQuestion(addedCategory === 'alimento' ? 'food' : 'drink');
  }
  function answerQuestion(yes: boolean) {
    const current = question;
    setQuestion(null);
    if (current === 'food') { if (!yes) setQuestion('drinks'); return; }
    if (yes) { setCategory('bebida'); return; }
    setTab('venta'); setPaymentDone(null); setTab('ventas');
  }
  function consumeLine(stock: Map<string, number>, line: CartItem) {
    for (const recipe of store.recipes.filter((recipe) => recipe.productId === line.productId)) stock.set(recipe.inventoryId, (stock.get(recipe.inventoryId) ?? 0) - recipe.quantity);
    for (const group of optionGroupsFor(line.productId)) for (const option of group.options) if (line.optionIds.includes(option.id)) stock.set(option.inventoryId, (stock.get(option.inventoryId) ?? 0) - option.quantity);
  }
  function collectPayment(method: 'efectivo' | 'tarjeta') {
    if (!cart.length) { setNotice('Agrega productos antes de cobrar.'); return; }
    const used = new Map(store.inventory.map((item) => [item.id, item.quantity]));
    cart.forEach((line) => consumeLine(used, line));
    const insufficient = store.inventory.find((item) => (used.get(item.id) ?? 0) < 0);
    if (insufficient) { setNotice(`No hay suficiente ${insufficient.name} para completar este pedido.`); return; }
    const order: Order = {
      id: newId(), at: new Date().toISOString(), total, method,
      lines: cart.map((line) => {
        const product = store.products.find((p) => p.id === line.productId)!;
        const options = selectedLineOptions(line).map((option) => option.name);
        return { name: product.name, variant: product.variant, price: product.price + selectedLineOptions(line).reduce((sum, option) => sum + (option.price ?? 0), 0), options };
      }),
    };
    setStore((current) => ({ ...current,
      inventory: current.inventory.map((item) => ({ ...item, quantity: used.get(item.id) ?? item.quantity })),
      orders: [order, ...current.orders],
      movements: [...current.movements, ...current.inventory.flatMap((item) => {
        const amount = item.quantity - (used.get(item.id) ?? item.quantity);
        return amount > 0 ? [{ id: newId(), at: order.at, item: item.name, amount, type: 'salida' as const, reason: `Venta ${order.id.slice(0, 8)}` }] : [];
      })],
    }));
    setPaymentDone(order); setCart([]); setNotice('');
  }
  function adjustStock(amount: number, type: 'entrada' | 'salida') {
    if (!adjusting || !Number.isFinite(amount) || amount <= 0) return;
    if (type === 'salida' && adjusting.quantity < amount) { setNotice(`Existencia insuficiente de ${adjusting.name}.`); return; }
    const delta = type === 'entrada' ? amount : -amount;
    setStore((current) => ({ ...current,
      inventory: current.inventory.map((item) => item.id === adjusting.id ? { ...item, quantity: item.quantity + delta } : item),
      movements: [{ id: newId(), at: new Date().toISOString(), item: adjusting.name, amount, type, reason: 'Ajuste manual' }, ...current.movements],
    }));
    setAdjusting(null); setNotice('Existencia actualizada.');
  }
  function addProduct(form: HTMLFormElement) {
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const amount = Math.round(Number(data.get('price')) * 100);
    const kind = String(data.get('category')) as 'alimento' | 'bebida';
    if (!name || !Number.isInteger(amount) || amount <= 0) { setNotice('Escribe nombre y precio válidos.'); return; }
    const inventoryId = String(data.get('inventoryId') ?? '');
    const recipeAmount = Number(data.get('recipeAmount'));
    if (!inventoryId || !Number.isInteger(recipeAmount) || recipeAmount <= 0) { setNotice('Selecciona el insumo y la cantidad que consume.'); return; }
    const product: Product = { id: newId(), name, category: kind, variant: String(data.get('variant') || '') || null, volume: null, price: amount, active: true };
    setStore((current) => ({ ...current, products: [...current.products, product], recipes: [...current.recipes, { productId: product.id, inventoryId, quantity: recipeAmount }] }));
    setProductForm(false); setNotice('Producto agregado al catálogo.');
  }
  async function installApp() { if (!installPrompt) return; await installPrompt.prompt(); setInstallPrompt(null); }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#venta" onClick={(event) => { event.preventDefault(); setTab('venta'); }}><img src="/brand.png" alt="El Esquite de Otito" /><span>El Esquite de Otito<small>Punto de venta</small></span></a>
      <div className="top-actions"><span className={`connection ${isOnline ? 'online' : 'offline'}`}><i />{isOnline ? 'Disponible' : 'Sin conexión'}</span>{installPrompt && <button className="install-button" onClick={() => void installApp()}>Instalar app</button>}</div>
    </header>
    <nav className="tabs" aria-label="Secciones">
      {([['venta', 'Venta'], ['inventario', 'Inventario'], ['catalogo', 'Catálogo'], ['ventas', 'Ventas']] as const).map(([key, label]) => <button key={key} className={tab === key ? 'tab active' : 'tab'} onClick={() => { setTab(key); setNotice(''); }}>{label}</button>)}
    </nav>
    <main>
      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Cerrar">×</button></div>}
      {tab === 'venta' && <>
        <div className="page-heading"><div><p className="eyebrow">HECHO AL MOMENTO</p><h1>¿Qué se te antoja?</h1><p>Elige algo para empezar el pedido.</p></div><span className="demo-tag">Demostración · Los datos quedan en este navegador</span></div>
        <div className="category-switch"><button className={category === 'alimento' ? 'chosen' : ''} onClick={() => setCategory('alimento')}>Comida</button><button className={category === 'bebida' ? 'chosen' : ''} onClick={() => setCategory('bebida')}>Bebidas</button></div>
        <section className="product-grid">{products.map((product) => <button className="product-card" key={product.id} onClick={() => startProduct(product)}>
          <span className="product-photo"><img src={imageFor(product)} alt={product.name} /></span><span className="product-info"><strong>{product.name}</strong>{product.variant && <small>{product.variant}{product.volume ? ` · ${product.volume} ml` : ''}</small>}<span className="product-bottom"><b>{money(product.price)}</b><span>Elegir <b>＋</b></span></span></span>
        </button>)}</section>
        {!products.length && <p className="empty">No hay productos activos en esta categoría.</p>}
      </>}
      {tab === 'inventario' && <section className="management"><div className="page-heading"><div><p className="eyebrow">EXISTENCIAS DE DEMOSTRACIÓN</p><h1>Inventario</h1><p>Se descuenta al cobrar una venta.</p></div></div><div className="table-wrap"><table><thead><tr><th>Insumo</th><th>Disponible</th><th>Mínimo</th><th></th></tr></thead><tbody>{store.inventory.map((item) => <tr key={item.id}><td>{item.name}</td><td><b className={item.quantity < item.minimum ? 'low' : ''}>{item.quantity.toLocaleString('es-MX')} {item.unit}</b></td><td>{item.minimum} {item.unit}</td><td><button className="text-button" onClick={() => setAdjusting(item)}>Ajustar</button></td></tr>)}</tbody></table></div></section>}
      {tab === 'catalogo' && <section className="management"><div className="page-heading"><div><p className="eyebrow">PRODUCTOS Y PRECIOS</p><h1>Catálogo</h1><p>Agrega productos o retira temporalmente los que no ofreces.</p></div><button className="primary" onClick={() => setProductForm(true)}>＋ Agregar producto</button></div><div className="catalog-list">{store.products.map((product) => <div className={`catalog-row ${!product.active ? 'inactive' : ''}`} key={product.id}><img src={imageFor(product)} alt=""/><div><b>{product.name}</b><small>{product.category === 'bebida' ? 'Bebida' : 'Alimento'}{product.variant ? ` · ${product.variant}` : ''}</small></div><strong>{money(product.price)}</strong><button className="text-button" onClick={() => setStore((current) => ({ ...current, products: current.products.map((p) => p.id === product.id ? { ...p, active: !p.active } : p) }))}>{product.active ? 'Quitar' : 'Activar'}</button></div>)}</div></section>}
      {tab === 'ventas' && <section className="management"><div className="page-heading"><div><p className="eyebrow">REGISTRO LOCAL</p><h1>Ventas</h1><p>{store.orders.length} pedido{store.orders.length === 1 ? '' : 's'} guardado{store.orders.length === 1 ? '' : 's'} en este navegador.</p></div></div>{store.orders.length ? <div className="sales-list">{store.orders.map((order) => <article className="sale-row" key={order.id}><div className="sale-top"><strong>{money(order.total)}</strong><time>{new Date(order.at).toLocaleString('es-MX')}</time><span className="payment-method">{order.method}</span></div><p>{order.lines.map((line) => `${line.name}${line.variant ? ` ${line.variant}` : ''}`).join(' · ')}</p><small>Pedido {order.id.slice(0, 8).toUpperCase()}</small></article>)}</div> : <p className="empty">Las ventas que registres aparecerán aquí.</p>}</section>}
    </main>
    {cart.length > 0 && tab === 'venta' && <div className="cartbar"><div><small>Pedido · {cart.length} artículo{cart.length === 1 ? '' : 's'}</small><strong>{money(total)}</strong></div><button className="primary" onClick={() => setTab('ventas')}>Revisar y cobrar</button></div>}
    {tab === 'ventas' && cart.length > 0 && <aside className="checkout-dock"><div><small>Pedido actual · {cart.length} artículos</small><strong>{money(total)}</strong></div><div className="checkout-lines">{cart.map((line) => { const product = store.products.find((item) => item.id === line.productId); return <div key={line.key}><span>{product?.name}{product?.variant ? ` · ${product.variant}` : ''}<small>{selectedLineOptions(line).map((option) => option.name).join(', ')}</small></span><b>{money(priceOf(line))}</b><button onClick={() => setCart((current) => current.filter((item) => item.key !== line.key))}>×</button></div>; })}</div><p>¿Cómo pagó?</p><div className="payment-actions"><button className="primary" onClick={() => collectPayment('efectivo')}>Cobrar en efectivo</button><button className="secondary" onClick={() => collectPayment('tarjeta')}>Tarjeta · terminal externa</button></div></aside>}

    {editing && activeProduct && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}><section className="dialog product-dialog"><button className="back-button" onClick={() => setEditing(null)}>‹ Volver al menú</button><div className="dialog-product"><img src={imageFor(activeProduct)} alt=""/><div><h2>{activeProduct.name}</h2><p>{activeProduct.variant}{activeProduct.volume ? ` · ${activeProduct.volume} ml` : ''}</p><b>{money(activeProduct.price)}</b></div></div><div className="modifier-list">{optionGroupsFor(activeProduct.id).map((group) => <section key={group.id}><header><strong>{group.name}</strong><small>{group.required ? 'Elige uno' : 'Personaliza'}</small></header>{group.options.map((option) => <label className="modifier" key={option.id}><input type={group.mode === 'single' ? 'radio' : 'checkbox'} name={group.id} checked={selected.includes(option.id)} onChange={() => setSelected((current) => group.mode === 'single' ? (current.includes(option.id) ? current : [...current.filter((id) => !group.options.some((o) => o.id === id)), option.id]) : current.includes(option.id) ? current.filter((id) => id !== option.id) : [...current, option.id])}/><span>{option.name}</span>{option.price ? <b>+{money(option.price)}</b> : null}</label>)}</section>)}</div><div className="dialog-actions"><button className="secondary" onClick={() => setEditing(null)}>Cancelar</button><button className="primary" onClick={addToCart}>Agregar al pedido</button></div></section></div>}
    {question && <div className="overlay"><section className="dialog question-dialog"><p className="eyebrow">EL ESQUITE DE OTITO</p><h2>{question === 'food' ? '¿Agregamos otro alimento?' : question === 'drinks' ? '¿Gusta agregar bebidas?' : '¿Otra bebida?'}</h2><p>También puedes volver al menú cuando quieras.</p><button className="primary full" onClick={() => answerQuestion(true)}>{question === 'drinks' ? 'Sí, ver bebidas' : 'Sí, agregar otro'}</button><button className="text-button full" onClick={() => answerQuestion(false)}>{question === 'food' ? 'No, terminar comida' : 'No, revisar pedido'}</button><button className="back-button" onClick={() => setQuestion(null)}>Volver al menú</button></section></div>}
    {paymentDone && <div className="overlay"><section className="dialog success-dialog"><span className="success-icon">✓</span><p className="eyebrow">VENTA REGISTRADA</p><h2>{money(paymentDone.total)}</h2><p>Guardada en este navegador.</p><small>Pedido {paymentDone.id.slice(0, 8).toUpperCase()}</small><button className="primary full" onClick={() => { setPaymentDone(null); setTab('venta'); setCategory('alimento'); }}>Nuevo pedido</button></section></div>}
    {adjusting && <div className="overlay"><form className="dialog form-dialog" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); adjustStock(Number(form.get('amount')), String(form.get('type')) as 'entrada' | 'salida'); }}><p className="eyebrow">INVENTARIO</p><h2>Ajustar {adjusting.name}</h2><p>Disponible: {adjusting.quantity} {adjusting.unit}</p><label>Movimiento<select name="type"><option value="entrada">Entrada</option><option value="salida">Salida</option></select></label><label>Cantidad<input name="amount" type="number" min="1" step="1" required autoFocus/></label><div className="dialog-actions"><button type="button" className="secondary" onClick={() => setAdjusting(null)}>Cancelar</button><button className="primary">Guardar</button></div></form></div>}
    {productForm && <div className="overlay"><form className="dialog form-dialog" onSubmit={(event) => { event.preventDefault(); addProduct(event.currentTarget); }}><p className="eyebrow">CATÁLOGO</p><h2>Nuevo producto</h2><label>Nombre<input name="name" required placeholder="Ej. Elote especial"/></label><label>Tipo<select name="category"><option value="alimento">Alimento</option><option value="bebida">Bebida</option></select></label><label>Precio en MXN<input name="price" type="number" min="1" step="0.01" required placeholder="52"/></label><label>Variante (opcional)<input name="variant" placeholder="Chico"/></label><label>Insumo consumido<select name="inventoryId" required>{store.inventory.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>)}</select></label><label>Cantidad consumida por venta<input name="recipeAmount" type="number" min="1" step="1" defaultValue="1" required/></label><div className="dialog-actions"><button type="button" className="secondary" onClick={() => setProductForm(false)}>Cancelar</button><button className="primary">Guardar producto</button></div></form></div>}
  </div>;
}

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
