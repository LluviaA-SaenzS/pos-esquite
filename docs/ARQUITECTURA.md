# El Esquite de Otito — Arquitectura técnica

> **Alcance vigente para la demostración web (7 de diciembre de 2026):** Por decisión expresa del usuario, la entrega activa es una PWA con React, TypeScript y Vite en `apps/pwa`, publicada como sitio estático en Vercel. Este cliente no usa Expo, backend ni SQLite. Conserva catálogo, inventario, ventas y movimientos en el almacenamiento local del navegador para que la demostración funcione también offline después de cargarla una vez. Los datos son locales a cada navegador y no se comparten entre dispositivos. La arquitectura Android/API/SQLite descrita abajo queda como propuesta futura, no como instrucción para la demostración actual. Si se requiere sincronización multi-dispositivo, evaluar Supabase antes de implementarla.

## 1. Arquitectura general

El sistema utiliza una arquitectura offline-first. SQLite local es la persistencia inmediata de la aplicación Android. Las ventas se registran y descuentan del inventario en una transacción local antes de intentar sincronizarse.

Componentes:

- Aplicación Android con React Native y TypeScript.
- SQLite en el dispositivo.
- Axios para comunicación HTTP.
- NetInfo para detectar cambios de conectividad; `/health` confirma la disponibilidad real del servidor.
- Backend Node.js con Express y TypeScript.
- SQLite en el backend, en una ruta persistente configurable.
- Contratos compartidos de API en `packages/contracts`, sin lógica de negocio.

El alcance contempla un dispositivo por punto de venta. No se implementa resolución de conflictos entre varios dispositivos.

## 2. Estructura del proyecto

```text
POS-esquite/
├── AGENTS.md
├── README.md
├── package.json
├── package-lock.json
├── docs/
│   ├── PROYECTO.md
│   └── ARQUITECTURA.md
├── packages/
│   └── contracts/
│       ├── package.json
│       └── src/
├── apps/
│   ├── mobile/
│   │   ├── android/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── screens/
│   │   │   ├── navigation/
│   │   │   ├── database/
│   │   │   ├── repositories/
│   │   │   ├── services/
│   │   │   ├── sync/
│   │   │   ├── hooks/
│   │   │   └── utils/
│   │   └── package.json
│   └── backend/
│       ├── src/
│       │   ├── app.ts
│       │   ├── server.ts
│       │   ├── config/
│       │   ├── database/
│       │   ├── routes/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── repositories/
│       │   ├── validators/
│       │   └── middleware/
│       ├── tests/
│       └── package.json
└── .gitignore
```

La estructura puede ajustarse por compatibilidad técnica justificada. No se crearán capas sin una responsabilidad concreta. Si el workspace raíz presenta incompatibilidades con React Native, los contratos se mantendrán equivalentes en ambas aplicaciones y se validará su correspondencia.

## 3. Convenciones de datos

- Las entidades sincronizadas usan UUID generados en el dispositivo.
- Los importes se guardan como enteros en centavos (`*_cents`).
- Las cantidades de inventario y receta se guardan como enteros en una unidad base escalada, identificada por `unit` (por ejemplo, gramos o mililitros). No usar `REAL` para cantidades de negocio.
- Fechas y horas se guardan en UTC con formato ISO 8601.
- Precios y subtotales del pedido son instantáneas del momento de la venta.
- Las tablas con borrado lógico de catálogo usan `active`; no se borran registros referenciados por ventas.

## 4. Modelo de datos

El modelo de negocio es equivalente en SQLite local y backend. La base local añade `sync_queue` y `device_config`; el backend añade `sync_receipts`. Las claves y restricciones UNIQUE deben existir en ambas bases donde aplique.

### Catálogo e inventario

#### `products`

`id TEXT PRIMARY KEY`, `name TEXT NOT NULL`, `description TEXT`, `category TEXT NOT NULL`, `variant_label TEXT`, `volume_ml INTEGER NULL`, `price_cents INTEGER NOT NULL CHECK(price_cents >= 0)`, `active INTEGER NOT NULL`, `updated_at TEXT NOT NULL`.

Cada tamaño vendible es un producto separado del catálogo, por ejemplo, elote en vaso grande, mediano y chico. El encargado puede activar/desactivar productos y agregar nuevos; no se borran filas que tengan historial asociado.

#### `modifier_groups`

`id TEXT PRIMARY KEY`, `product_id TEXT NOT NULL REFERENCES products(id)`, `name TEXT NOT NULL`, `selection_mode TEXT NOT NULL CHECK(selection_mode IN ('single','multiple'))`, `required INTEGER NOT NULL`, `min_select INTEGER NOT NULL`, `max_select INTEGER NULL`, `sort_order INTEGER NOT NULL`.

Los grupos permiten, por ejemplo, elegir exactamente una bolsa de papa en Tostilocos y personalizar ingredientes marcados por defecto o disponibles sin marcar. El grupo también puede representar una bebida opcional.

#### `modifier_options`

`id TEXT PRIMARY KEY`, `group_id TEXT NOT NULL REFERENCES modifier_groups(id)`, `name TEXT NOT NULL`, `price_cents INTEGER NOT NULL DEFAULT 0 CHECK(price_cents >= 0)`, `linked_product_id TEXT NULL REFERENCES products(id)`, `default_selected INTEGER NOT NULL`, `active INTEGER NOT NULL`, `sort_order INTEGER NOT NULL`.

Las opciones de bolsa e ingredientes no añaden precio según el catálogo inicial. Las opciones de bebida enlazan con un producto de bebida y toman su precio vigente al agregarse al pedido. Las cantidades y recetas iniciales de demostración están definidas en `docs/PROYECTO.md`; deben cargarse como datos de ejemplo editables, no como valores fijos en la lógica de venta.

#### `inventory_items`

`id TEXT PRIMARY KEY`, `name TEXT NOT NULL`, `unit TEXT NOT NULL`, `quantity_scaled INTEGER NOT NULL CHECK(quantity_scaled >= 0)`, `minimum_scaled INTEGER NOT NULL CHECK(minimum_scaled >= 0)`, `updated_at TEXT NOT NULL`.

#### `recipes`

`id TEXT PRIMARY KEY`, `product_id TEXT NULL REFERENCES products(id)`, `modifier_option_id TEXT NULL REFERENCES modifier_options(id)`, `inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id)`, `quantity_scaled INTEGER NOT NULL CHECK(quantity_scaled > 0)`.

Una receta referencia exactamente un `product_id` o un `modifier_option_id` (`CHECK`, XOR). La combinación de producto/opción e insumo debe ser única. Esto permite consumir ingredientes solo cuando están seleccionados.

### Ventas

#### `devices`

`id TEXT PRIMARY KEY`, `created_at TEXT NOT NULL`. El cliente conserva su UUID en `device_config` y lo envía como `device_id`.

#### `orders`

`id TEXT PRIMARY KEY`, `device_id TEXT NOT NULL REFERENCES devices(id)`, `created_at TEXT NOT NULL`, `total_cents INTEGER NOT NULL CHECK(total_cents >= 0)`.

#### `order_items`

`id TEXT PRIMARY KEY`, `order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT`, `product_id TEXT NOT NULL REFERENCES products(id)`, `quantity INTEGER NOT NULL CHECK(quantity > 0)`, `unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents >= 0)`, `subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents >= 0)`.

#### `order_item_modifiers`

`id TEXT PRIMARY KEY`, `order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT`, `modifier_option_id TEXT NOT NULL REFERENCES modifier_options(id)`, `quantity INTEGER NOT NULL CHECK(quantity > 0)`, `unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents >= 0)`, `subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents >= 0)`.

#### `payments`

`id TEXT PRIMARY KEY`, `order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT`, `method TEXT NOT NULL CHECK(method IN ('efectivo','tarjeta'))`, `amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0)`, `created_at TEXT NOT NULL`.

La primera versión asume un pago por el total del pedido; no contempla pagos divididos ni abonos. El sistema solo registra el método: no procesa pagos ni guarda datos bancarios.

#### `inventory_movements`

`id TEXT PRIMARY KEY`, `device_id TEXT NOT NULL REFERENCES devices(id)`, `inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id)`, `type TEXT NOT NULL CHECK(type IN ('entrada','salida'))`, `quantity_scaled INTEGER NOT NULL CHECK(quantity_scaled > 0)`, `reason TEXT NOT NULL`, `reference_id TEXT`, `created_at TEXT NOT NULL`.

`reference_id` contiene el UUID del pedido en los consumos de venta. Los movimientos son inmutables; una corrección se representa con otro movimiento.

### Sincronización local y recibos del servidor

#### `sync_queue` (solo local)

`id TEXT PRIMARY KEY`, `entity_type TEXT NOT NULL`, `entity_id TEXT NOT NULL`, `operation TEXT NOT NULL`, `status TEXT NOT NULL CHECK(status IN ('pending','syncing','error','synced'))`, `attempts INTEGER NOT NULL DEFAULT 0`, `last_error TEXT`, `payload_json TEXT`, `created_at TEXT NOT NULL`, `UNIQUE(entity_type, entity_id, operation)`.

La cola contiene paquetes de venta (`entity_type = sale`, `entity_id` igual al UUID del pedido), movimientos manuales de inventario y cambios de producto. `payload_json` conserva los datos necesarios para reintentar altas y cambios de estado del catálogo sin conexión. Los fallos no eliminan operaciones pendientes.

#### `device_config` (solo local)

`key TEXT PRIMARY KEY`, `value TEXT NOT NULL`. Debe conservar `device_id` estable y cualquier cursor mínimo que se defina para sincronización.

#### `sync_receipts` (solo backend)

`operation_id TEXT PRIMARY KEY`, `device_id TEXT NOT NULL REFERENCES devices(id)`, `received_at TEXT NOT NULL`, `result_json TEXT NOT NULL`.

El recibo de operación es la clave de idempotencia. El servidor conserva la respuesta para devolverla en reintentos.

## 5. Relaciones

- `products` tiene grupos de personalización `modifier_groups`, y cada grupo contiene `modifier_options`.
- `products` y `modifier_options` se relacionan con `inventory_items` mediante `recipes`.
- `orders` tiene varios `order_items`; cada renglón puede tener varios `order_item_modifiers`.
- Cada `order` tiene exactamente un `payment` en esta versión.
- `inventory_movements` pertenece a un insumo y a un dispositivo; los movimientos de venta referencian el pedido de origen.
- `sync_queue` local referencia ventas, movimientos manuales y cambios de catálogo por identificador estable.
- `sync_receipts` registra una sola confirmación por UUID de operación.

## 6. Consistencia de venta e inventario

La aplicación crea pedido, renglones, opciones seleccionadas, pago, movimientos de consumo, actualización de existencias y entrada de cola dentro de una sola transacción SQLite. Si una existencia resulta insuficiente, se revierte la operación completa y no se registra la venta.

El servidor recalcula subtotales y total usando las cantidades y precios unitarios capturados en el paquete. Rechaza discrepancias, importes negativos, referencias inválidas y una operación mal formada. Los valores de catálogo vigentes pueden actualizar ventas futuras, pero no reescriben precios históricos.

El dispositivo no vende si su copia local indica existencias insuficientes para cualquiera de los insumos elegidos. Al operar offline, esa verificación se basa en el inventario local; el alcance de un dispositivo por punto de venta reduce, pero no elimina, diferencias hasta la próxima sincronización. Las recetas y umbrales iniciales son de demostración y el encargado puede ajustarlos.

## 7. Sincronización

Cada venta se sincroniza como un paquete atómico que incluye pedido, renglones, opciones seleccionadas, pago y movimientos. No se envían por separado el pedido y el cobro, para evitar que el backend acepte solo una parte de la venta.

1. La app persiste la venta completa y su entrada de cola en una transacción local.
2. NetInfo informa cambios de conectividad.
3. Antes de enviar, la app consulta `GET /health`; conectividad de red por sí sola no demuestra que el backend esté disponible.
4. La app selecciona paquetes pendientes y los envía mediante Axios con timeout.
5. El servidor valida el paquete e inicia una transacción. Si `operation_id` ya está en `sync_receipts`, devuelve el resultado previo sin repetir efectos.
6. Si es nuevo, el servidor inserta los datos, aplica movimientos y registra el recibo en la misma transacción.
7. La app marca como sincronizados el paquete y sus entidades locales solo después de recibir y validar la confirmación.
8. Ante fallos, conserva el paquete, incrementa intentos y actualiza el último error; los reintentos usan espera progresiva y pueden reanudarse al volver la conexión.

La detección de conectividad y el health check no sustituyen el manejo de timeout, respuestas inválidas o errores recuperables. No se considera sincronizada una operación solo por haber iniciado una solicitud.

Los cambios de catálogo se procesan en el orden de la cola. El alta envía el UUID creado en el dispositivo y su receta; el backend trata la repetición del mismo UUID como idempotente. Los cambios de activación usan PATCH. Si un alta falla, los cambios posteriores del mismo producto esperan a un nuevo intento.

## 8. API inicial

- `GET /health`: disponibilidad del servidor y base de datos.
- `GET /catalog`: productos, grupos y opciones de personalización, recetas y versión de catálogo para inicializar/actualizar la copia local.
- `POST /catalog/products`, `PATCH /catalog/products/:id` y `DELETE /catalog/products/:id`: alta idempotente por UUID, edición y activación/desactivación; DELETE conserva referencias históricas.
- `PUT /catalog/products/:id/recetas` y `PUT /catalog/options/:id/recetas`: reemplazar la receta configurable de un producto u opción.
- `GET /inventario`: existencias y umbrales actuales.
- `POST /inventario/movimientos`: registrar entradas/salidas manuales con UUID idempotente.
- `POST /sync/ventas`: enviar paquete atómico de venta; `operation_id` es idempotente.
- `GET /pedidos` y `GET /pedidos/:id`: consulta de pedidos recibidos.

Las rutas mantienen nombres en español. `POST /cobro` no se usa para sincronizar, porque el cobro forma parte del paquete atómico de venta.

## 9. Dependencias principales

Versiones exactas deben fijarse en `package.json` y en el lockfile al elegir versiones compatibles durante la implementación.

### Móvil

- React Native y TypeScript.
- React Navigation.
- SQLite compatible con la versión de React Native seleccionada; validar integración Android antes de fijar el paquete.
- `@react-native-community/netinfo`.
- Axios.
- Generador UUID compatible con el runtime React Native.
- Zod, si se adopta para validación compartida de contratos.

### Backend

- Node.js LTS y TypeScript.
- Express.
- SQLite mediante `better-sqlite3` para un proceso backend sencillo; confirmar que el despliegue elegido soporte su módulo nativo y almacenamiento persistente.
- Zod para validar solicitudes.
- `dotenv` para configuración local por entorno.
- Vitest y Supertest para pruebas unitarias y de integración.

### Monorepo

- npm workspaces y un `package-lock.json` raíz, siempre que la integración con React Native resulte estable. Si no, mantener instalaciones separadas y contratos sincronizados sin forzar el workspace.

## 10. Configuración y despliegue

La ruta de SQLite del servidor se configura mediante variable de entorno y debe residir en almacenamiento persistente. El backend requiere HTTPS fuera del entorno local. No desplegar SQLite en un sistema de archivos efímero ni depender de almacenamiento temporal de Vercel.

El catálogo, las recetas y las existencias comienzan con datos de demostración versionados junto con la aplicación/backend. El encargado puede agregar o desactivar productos, editar recetas e inventario; las cantidades iniciales y umbrales están especificados en `docs/PROYECTO.md` y son ilustrativos. El catálogo del backend se entrega al móvil mediante `/catalog`; la aplicación conserva una copia local utilizable offline. Las recetas son configurables y no deben codificarse como constantes en la lógica de venta.

La captura admite varios productos y unidades por pedido. Después de agregar cada alimento se pregunta si se desea agregar otro; al terminar los alimentos se pregunta si se desean bebidas. Una respuesta afirmativa permite elegir sabor, tamaño y cantidad, y agregar más bebidas antes de mostrar el resumen y cobrar. El pedido y sus detalles quedan en una única transacción local y se sincronizan juntos.

## 11. Pruebas de calidad

La etapa de pruebas debe cubrir como mínimo las operaciones atómicas de venta, cálculos, consumo/rechazo de inventario, offline y recuperación, reintentos idempotentes, persistencia tras reinicio y consistencia de movimientos. El objetivo de cobertura backend es 80 % o superior. Las pruebas de carga y estrés se ejecutan como etapa de validación, no como requisito de cada cambio de documentación.
