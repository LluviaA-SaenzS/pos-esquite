# El Esquite de Otito — Especificación del proyecto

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

Características:

- Consultar existencias.
- Actualizar cantidades.
- Registrar entradas y salidas.
- Configurar un umbral mínimo por insumo.
- Mostrar alertas de existencias bajas.
- Consultar y actualizar el inventario sin conexión.

El consumo de insumos debe definirse mediante cantidades configurables por producto y topping.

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

