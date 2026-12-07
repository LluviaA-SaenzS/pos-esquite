# El Esquite de Otito — Arquitectura técnica

## 1. Arquitectura general

El sistema utiliza una arquitectura offline-first.

La aplicación Android mantiene una base de datos SQLite local que permite registrar pedidos, cobros y movimientos de inventario sin depender del servidor.

Cuando existe conexión, la aplicación sincroniza las operaciones pendientes con el backend.

Componentes:

- Aplicación móvil React Native.
- Base de datos SQLite local.
- Cliente HTTP Axios.
- Detección de conectividad NetInfo.
- Backend Node.js con Express.
- Base de datos SQLite del servidor.

## 2. Estructura del proyecto

```text
el-esquite-de-otito/
│
├── AGENTS.md
├── README.md
├── docs/
│   ├── PROYECTO.md
│   └── ARQUITECTURA.md
│
├── apps/
│   ├── mobile/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── screens/
│   │   │   ├── navigation/
│   │   │   ├── database/
│   │   │   ├── services/
│   │   │   ├── repositories/
│   │   │   ├── sync/
│   │   │   ├── hooks/
│   │   │   ├── types/
│   │   │   └── utils/
│   │   └── package.json
│   │
│   └── backend/
│       ├── src/
│       │   ├── config/
│       │   ├── database/
│       │   ├── routes/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── repositories/
│       │   ├── middleware/
│       │   ├── validators/
│       │   └── utils/
│       ├── tests/
│       └── package.json
│
└── .gitignore
```

La estructura puede ajustarse durante la implementación si existe una justificación técnica.

No crear archivos o capas innecesarias.

## 3. Base de datos local

SQLite local es la persistencia inmediata de la aplicación.

Tablas propuestas:

### products

Catálogo de tipos de elote.

Campos principales:

- id
- name
- description
- price
- active

### toppings

Catálogo de ingredientes adicionales.

Campos principales:

- id
- name
- price
- active

### inventory

Existencias locales de insumos.

Campos principales:

- id
- name
- quantity
- unit
- minimum_quantity

### recipes

Define el consumo de insumos por producto o topping.

Campos principales:

- id
- product_id (nullable)
- topping_id (nullable)
- inventory_id
- quantity_required

Debe existir una referencia válida a un producto o topping, pero no a ambos simultáneamente.

### orders

Pedidos registrados.

Campos principales:

- id (UUID)
- created_at
- total
- sync_status
- sync_error (nullable)

### order_items

Productos incluidos en cada pedido.

Campos principales:

- id
- order_id
- product_id
- quantity
- unit_price
- subtotal

### order_item_toppings

Toppings asociados a cada producto.

Campos principales:

- id
- order_item_id
- topping_id
- quantity
- unit_price
- subtotal

### payments

Registro de cobros.

Campos principales:

- id (UUID)
- order_id
- payment_method
- amount
- created_at
- sync_status

Métodos de pago iniciales:

- efectivo
- tarjeta

El sistema no procesa tarjetas ni almacena información bancaria.

### inventory_movements

Registro de entradas y salidas de inventario.

Campos principales:

- id (UUID)
- inventory_id
- movement_type
- quantity
- reason
- reference_id
- created_at
- sync_status

### sync_queue

Cola persistente de operaciones pendientes.

Campos principales:

- id (UUID)
- entity_type
- entity_id
- operation
- status
- attempts
- last_error
- created_at

### device_config

Configuración persistente del dispositivo.

Campos principales:

- key
- value

Debe conservar un device_id UUID estable.

## 4. Base de datos del backend

El backend utiliza SQLite independiente.

Debe almacenar:

- Pedidos recibidos.
- Productos y toppings.
- Cobros.
- Inventario.
- Movimientos de inventario.
- Identificadores de operaciones procesadas.
- Identificador del dispositivo de origen.

Las operaciones recibidas deben identificarse mediante UUID para evitar duplicados.

La base de datos debe almacenarse en una ruta persistente configurable mediante variables de entorno.

## 5. Reglas de consistencia de datos

### Pedidos y cobros

- Cada pedido debe tener un UUID único.
- Cada cobro debe estar asociado a un pedido.
- No se debe registrar dos veces el mismo cobro.
- El total debe calcularse utilizando los precios y cantidades registrados.
- El servidor debe validar los datos recibidos.

### Inventario

- Cada producto y topping puede consumir diferentes cantidades de insumos.
- El consumo debe definirse mediante recetas configurables.
- Descontar inventario dentro de una transacción local.
- Si no hay existencias suficientes, cancelar la operación completa.
- Registrar cada movimiento mediante un UUID.
- No modificar directamente el historial de movimientos.

### Importes

- Utilizar una representación monetaria exacta, preferentemente enteros en centavos.
- Evitar cálculos monetarios con números de punto flotante sin control.
- Guardar los precios aplicados al momento de la venta para conservar el historial.

## 6. Sincronización

### Identificación

Cada dispositivo debe tener un device_id UUID persistente.

Cada pedido, cobro y movimiento debe contar con su propio UUID.

No utilizar un mismo identificador para distintas operaciones.

### Flujo

1. Registrar la operación en SQLite local.
2. Registrar su entrada en sync_queue dentro de la misma transacción.
3. Detectar conectividad mediante NetInfo.
4. Consultar el endpoint /health.
5. Recuperar las operaciones pendientes.
6. Enviar operaciones al backend mediante Axios.
7. Validar y procesar las operaciones en el servidor.
8. Evitar duplicados mediante identificadores únicos.
9. Confirmar la recepción de las operaciones.
10. Actualizar los estados locales como sincronizados.

### Reintentos

- Configurar timeout para solicitudes HTTP.
- Utilizar reintentos con espera progresiva.
- Evitar reintentos ilimitados sin control.
- Conservar las operaciones que fallen.
- Registrar el último error.
- Permitir reanudar la sincronización.

### Idempotencia

El servidor debe garantizar que recibir varias veces una misma operación no produzca duplicados.

Utilizar restricciones UNIQUE sobre los identificadores de las operaciones.

Una operación ya procesada debe devolver una respuesta válida sin volver a aplicar sus efectos.

### Conflictos

El sistema está diseñado para un solo dispositivo por punto de venta.

No implementar resolución de conflictos entre varios vendedores o dispositivos.

Los movimientos de inventario deben sincronizarse como operaciones identificables e independientes, evitando sobrescribir indiscriminadamente el historial.

## 7. API

### Health check

GET /health

Verifica que el backend se encuentre disponible.

### Pedidos

- POST /pedidos
- GET /pedidos
- GET /pedidos/:id

### Cobros

- POST /cobro

### Inventario

- GET /inventario
- POST /inventario/movimientos

Las rutas definitivas pueden ajustarse para mantener una API coherente, documentada y fácil de probar.

## 8. Comunicación

Axios debe configurarse con:

- URL base configurable.
- Timeout.
- Manejo centralizado de errores.
- Reintentos controlados para operaciones recuperables.
- Identificadores de operación para idempotencia.

NetInfo detecta cambios de conectividad, pero no garantiza que el backend sea accesible.

Por ello, siempre debe realizarse una comprobación del servidor antes de sincronizar.

## 9. Seguridad

- Utilizar variables de entorno.
- Validar entradas.
- No confiar en los totales enviados por el cliente.
- No almacenar datos de tarjetas.
- No exponer rutas internas ni errores sensibles.
- Utilizar HTTPS en despliegues externos.

## 10. Despliegue

La aplicación principal se ejecuta en Android.

El backend Express y su base SQLite deben alojarse en un entorno con almacenamiento persistente.

La demostración web, si se implementa, será un despliegue complementario y no sustituirá las pruebas de la aplicación Android.

Vercel puede utilizarse para alojar la interfaz web, pero no debe utilizarse almacenamiento temporal como sustituto de una base de datos persistente.

## 11. Pruebas técnicas

Comprobar como mínimo:

- Registro de pedidos.
- Registro de cobros.
- Descuento de inventario.
- Rechazo de pedidos sin existencias suficientes.
- Operaciones sin internet.
- Recuperación de conectividad.
- Reintentos.
- Prevención de duplicados.
- Sincronización de pedidos y cobros.
- Consistencia de movimientos de inventario.
- Persistencia de datos después de cerrar y abrir la aplicación.

