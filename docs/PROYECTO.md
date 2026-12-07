# El Esquite de Otito — Especificación del proyecto

> **Prioridad vigente para la entrega de demostración (7 de diciembre de 2026):** El usuario cambió el objetivo inmediato a una PWA fácil de publicar y ver en Vercel. `apps/pwa` es el cliente activo. Se prioriza que la venta, el cobro y el inventario funcionen en un solo navegador, con persistencia local y caché offline; no se exige Android, Expo, backend ni sincronización para esta demo. Los requisitos Android/SQLite/API que siguen describen el alcance original y pueden retomarse después si se solicita.

## 1. Descripción general

El Esquite de Otito es un sistema de punto de venta para un negocio de elotes preparados.

Consiste en una aplicación móvil para Android que permite agilizar la toma de pedidos personalizados, registrar cobros y controlar los insumos utilizados en la preparación de los productos.

El sistema debe funcionar sin conexión a internet, almacenando las operaciones en el dispositivo y sincronizándolas automáticamente cuando se recupere la conectividad.

El prototipo está diseñado para utilizarse en un solo dispositivo Android por punto de venta.

## 2. Objetivo

Desarrollar un prototipo funcional que permita:

- Registrar pedidos personalizados.
- Calcular y registrar cobros.
- Consultar y actualizar inventario.
- Trabajar sin conexión a internet.
- Sincronizar automáticamente las operaciones pendientes.
- Evitar la pérdida y duplicación de pedidos.

La prioridad es ofrecer una experiencia rápida, sencilla y confiable para el vendedor.

## 3. Alcance funcional

### 3.1 Captura de pedidos

- Seleccionar el tipo de elote.
- Personalizar cada pedido mediante toppings.
- Utilizar un catálogo configurable de productos y toppings.
- Registrar cada pedido con un UUID generado en el dispositivo.
- Guardar fecha, hora, productos, toppings, cantidades, total y estado de sincronización.
- Registrar primero el pedido en SQLite local.
- Descontar los insumos correspondientes del inventario local.
- Advertir cuando no existan suficientes insumos críticos.
- Evitar registrar pedidos que no puedan prepararse por falta de existencias.
- Permitir al encargado agregar y quitar productos del catálogo.
- Permitir incluir o quitar ingredientes durante la captura, respetando la selección inicial configurada por producto.
- Mostrar los productos y variantes definidos en la sección 3.6 como catálogo inicial.
- Permitir agregar varios productos y unidades al mismo pedido.
- Después de capturar la comida, preguntar si desea agregar bebidas; permitir agregar una o más bebidas antes de continuar al resumen y cobro.

Meta de rendimiento: captura de pedido en menos de 3 segundos, bajo condiciones normales de operación.

### 3.2 Cobro

- Calcular el total del pedido.
- Permitir registrar el método de pago.
- Asociar el cobro con su pedido correspondiente.
- Guardar la información localmente.
- Permitir registrar pagos en efectivo o tarjeta.

Los pagos con tarjeta se realizan mediante terminales externas, como Clip.

El sistema únicamente registra el método de pago. No procesa pagos ni almacena información de tarjetas.

Meta de rendimiento: captura y cobro en menos de 3 segundos por pedido, bajo condiciones normales de operación.

### 3.3 Inventario

Controlar los siguientes insumos críticos:

- Elote.
- Mayonesa.
- Queso.
- Chile.
- Limón.
- Vasos.
- Crema, ramen, pepino, cacahuate, chamoy, Clamato, cuerito, salsa Valentina y bolsas de papa, según las recetas configuradas.

Características:

- Consultar existencias.
- Actualizar cantidades.
- Registrar entradas y salidas.
- Configurar un umbral mínimo por insumo.
- Mostrar alertas de existencias bajas.
- Consultar y actualizar el inventario sin conexión.

El consumo de insumos se define mediante cantidades configurables por producto y opción de ingrediente.

El inventario se descuenta según los ingredientes y opciones que realmente quedaron seleccionados en el pedido, usando las recetas configuradas. Las cantidades iniciales de demostración aparecen en la sección 3.8.

### 3.6 Catálogo inicial

El catálogo inicial tendrá estos productos y precios en MXN:

| Producto / variante | Precio | Volumen | Selección al capturar |
|---|---:|---:|---|
| Elote entero | $52 | — | Mayonesa, chile en polvo, queso y crema incluidos por defecto; editables en la compra. |
| Elote en vaso grande | $78 | 1 litro | Mayonesa, chile en polvo, queso y crema incluidos por defecto; editables en la compra. |
| Elote en vaso mediano | $67 | 500 ml | Mismos ingredientes por defecto, editables. |
| Elote en vaso chico | $58 | 250 ml | Mismos ingredientes por defecto, editables. |
| Tostilocos | $130 | — | Elegir un tipo de bolsa; pepino, Clamato, cuerito, salsa Valentina y limón incluidos por defecto. Elote, ramen y chamoy disponibles, sin marcar por defecto. |
| Bebida chica | $25 | 400 ml | Opcional y sin seleccionar por defecto. |
| Bebida grande | $38 | 600 ml | Opcional y sin seleccionar por defecto. |

Las bebidas disponibles son Coca-Cola, Sprite, Manzanita y Fanta. El tipo de bolsa para Tostilocos debe elegirse al capturar entre Doritos, Tostitos y Takis. El encargado podrá mantener el catálogo agregando y quitando productos. No se deben borrar físicamente productos ya referenciados por ventas históricas.

La selección por defecto de cada ingrediente se configura en el catálogo y puede cambiarse para cada pedido. Solo los ingredientes y opciones seleccionados consumen inventario. Las cantidades iniciales de receta están definidas en la sección 3.8 como valores inventados para la demostración. Se permiten varias bebidas en un pedido.

### 3.7 Flujo de captura de demostración

1. El vendedor agrega el primer alimento y personaliza sus ingredientes/opciones.
2. La app pregunta «¿Desea agregar otro alimento?» (sí/no). Si responde sí, se agrega otro producto o unidad y se repite la pregunta; así se permiten varios elotes, Tostilocos y combinaciones en un pedido.
3. Al terminar los alimentos, la app pregunta «¿Desea agregar bebidas?» (sí/no). Si responde sí, se eligen tamaño, sabor y cantidad; se pueden agregar varias bebidas.
4. Se muestra el resumen completo y el total para registrar el cobro.

### 3.8 Inventario de demostración

La aplicación inicia con existencias variadas y recetas de ejemplo, editables desde el módulo de inventario/catálogo. Todas las cantidades de esta sección son datos de demostración inventados y no representan existencias o porciones reales del negocio. Se usan únicamente para que el prototipo pueda demostrar ventas, descuento de existencias y alertas desde la primera ejecución.

#### Receta por producto

| Producto | Consumos por unidad vendida |
|---|---|
| Elote entero | 1 elote, 20 g mayonesa, 3 g chile, 25 g queso, 20 ml crema |
| Vaso grande (1 L) | 2 elotes, 1 vaso grande, 35 g mayonesa, 5 g chile, 45 g queso, 40 ml crema |
| Vaso mediano (500 ml) | 1 elote, 1 vaso mediano, 25 g mayonesa, 3 g chile, 30 g queso, 25 ml crema |
| Vaso chico (250 ml) | 1 elote, 1 vaso chico, 15 g mayonesa, 2 g chile, 18 g queso, 15 ml crema |
| Tostilocos | 1 bolsa elegida, 50 g pepino, 60 ml Clamato, 40 g cuerito, 10 ml salsa Valentina, 1 limón |
| Bebida chica (400 ml) | 1 botella del sabor elegido |
| Bebida grande (600 ml) | 1 botella del sabor elegido |

En Tostilocos, las opciones opcionales consumen adicionalmente: elote 1 pieza, ramen 1 paquete, cacahuate 20 g y chamoy 20 ml. Solo se descuentan las opciones seleccionadas. Las opciones incluidas por defecto consumen según la receta cuando permanecen seleccionadas.

#### Existencias y umbrales iniciales de demostración

El umbral mínimo activa la alerta de existencia baja cuando la cantidad disponible queda por debajo de ese valor.

| Insumo | Existencia inicial | Umbral mínimo | Unidad |
|---|---:|---:|---|
| Elote | 40 | 8 | piezas |
| Mayonesa | 3,000 | 500 | g |
| Chile en polvo | 1,200 | 200 | g |
| Queso | 2,500 | 400 | g |
| Crema | 2,000 | 300 | ml |
| Limón | 35 | 8 | piezas |
| Vasos chicos | 40 | 10 | piezas |
| Vasos medianos | 30 | 8 | piezas |
| Vasos grandes | 20 | 5 | piezas |
| Bolsas Doritos | 10 | 3 | piezas |
| Bolsas Tostitos | 18 | 3 | piezas |
| Bolsas Takis | 8 | 3 | piezas |
| Ramen | 25 | 5 | paquetes |
| Pepino | 12,000 | 3,000 | g |
| Cacahuate | 1,800 | 300 | g |
| Chamoy | 1,000 | 250 | ml |
| Clamato | 1,500 | 300 | ml |
| Cuerito | 1,200 | 250 | g |
| Salsa Valentina | 900 | 200 | ml |
| Bebidas de cada sabor chica | 8 | 2 | piezas por sabor |
| Bebidas de cada sabor grande | 5 | 1 | piezas por sabor |

### 3.4 Modo offline

Todas las operaciones deben guardarse primero en SQLite local.

Esto incluye:

- Pedidos.
- Cobros.
- Movimientos de inventario.
- Estados de sincronización.

Cada operación debe conservar un identificador único y un estado que permita conocer si está pendiente, sincronizada o presenta un error.

La aplicación debe continuar funcionando aunque no exista conexión a internet.

### 3.5 Sincronización

- Detectar cambios de conectividad mediante NetInfo.
- Confirmar que el servidor realmente responde mediante un health check.
- Consultar las operaciones pendientes.
- Enviar las operaciones utilizando Axios.
- Configurar tiempos de espera y reintentos controlados.
- Actualizar el estado local después de recibir confirmación del servidor.
- Evitar duplicados utilizando identificadores UUID.
- Conservar los registros cuando se produzcan errores.
- Reanudar automáticamente la sincronización cuando se recupere la conexión.

La sincronización está diseñada para un dispositivo por punto de venta.

## 4. Backend

Implementar un servidor Node.js con Express.

Rutas principales:

- `/pedidos`
- `/cobro`
- `/inventario`
- `/health`

Características:

- Separación modular de rutas.
- Validación de datos de entrada.
- Middleware de manejo de errores.
- Persistencia mediante SQLite.
- Identificación de operaciones mediante UUID.
- Protección contra operaciones duplicadas.
- Respuestas consistentes para el cliente móvil.

## 5. Identidad visual y experiencia de usuario

### 5.1 Concepto

La interfaz debe transmitir la identidad de un negocio mexicano de elotes preparados.

Debe ser moderna, cálida, sencilla y funcional.

No debe parecer una plantilla genérica de administración ni una interfaz generada automáticamente por IA.

### 5.2 Dirección visual

Paleta inicial:

- Crema: `#F8F4E9`
- Verde principal: `#315C43`
- Amarillo: `#E9B949`
- Terracota: `#C66B45`
- Café oscuro: `#302B25`

Utilizar estos colores como base y mantener una jerarquía visual clara.

### 5.3 Principios de diseño

- Priorizar la funcionalidad sobre la decoración.
- Reducir la cantidad de pasos para registrar un pedido.
- Utilizar controles táctiles grandes.
- Mantener visibles los precios y el total.
- Evitar elementos decorativos innecesarios.
- Evitar gradientes y sombras excesivas.
- No convertir todas las secciones en tarjetas.
- Mantener una apariencia consistente entre pantallas.
- Mostrar mensajes claros y comprensibles.

### 5.4 Pantallas principales

1. Inicio / Punto de venta.
2. Selección de tipo de elote.
3. Personalización de toppings.
4. Resumen y cobro.
5. Inventario.
6. Estado de sincronización.

No agregar pantallas de funciones fuera del alcance.

## 6. Requisitos de calidad

### Rendimiento

- Captura de pedido en menos de 3 segundos.
- Captura y cobro en menos de 3 segundos.
- Operaciones locales sin depender de la latencia de internet.

### Exactitud

Los productos, toppings, cantidades y precios registrados deben coincidir con el pedido y el cobro almacenados.

### Disponibilidad

Objetivo de disponibilidad del backend de al menos 99 % durante el horario de venta.

La aplicación debe seguir permitiendo ventas locales cuando el backend no esté disponible.

### Pruebas

- Pruebas unitarias del backend con cobertura mínima del 80 %.
- Pruebas de integración de la API.
- Pruebas de integración de la aplicación y sincronización.
- Pruebas de escenarios offline.
- Pruebas de carga y estrés simulando periodos de alta demanda.

## 7. Tecnologías

### Aplicación móvil

- React Native.
- TypeScript.
- Axios.
- SQLite.
- NetInfo.

### Backend

- Node.js.
- Express.
- SQLite.

### Herramientas

- Git.
- npm.
- Lockfile de dependencias.
- Codex como agente de desarrollo.
- Figma para diseño de interfaz.

## 8. Fuera de alcance

No implementar:

- Procesamiento de pagos con tarjeta.
- Emisión de facturas CFDI.
- Aplicación para iOS.
- Integraciones con sistemas externos.
- Pedidos a domicilio.
- Promociones avanzadas.
- Sincronización de varios dispositivos por punto de venta.

## 9. Entregables

- Código de la aplicación Android.
- Código del backend.
- Estructura organizada de carpetas.
- Esquema de las bases de datos.
- Instrucciones de instalación y ejecución.
- Pruebas unitarias.
- Pruebas de integración.
- Datos de ejemplo para productos, toppings e insumos.
- Prototipo funcional demostrable.

## 10. Criterio de finalización

El prototipo se considera funcional cuando sea posible:

1. Abrir la aplicación Android.
2. Consultar el catálogo.
3. Registrar y personalizar un pedido.
4. Calcular y registrar el cobro.
5. Descontar los insumos correspondientes.
6. Realizar todas estas operaciones sin conexión.
7. Recuperar la conexión y sincronizar las operaciones.
8. Comprobar que no existan pedidos duplicados ni movimientos inconsistentes.

