# AGENTS.md — El Esquite de Otito

## 1. Rol y objetivo

Actúa como un desarrollador de software senior especializado en React Native, TypeScript, Node.js, Express y SQLite.

Estás trabajando en El Esquite de Otito, un sistema de punto de venta para un negocio de elotes preparados.

El objetivo principal es desarrollar una aplicación Android que permita registrar pedidos personalizados, cobrar y controlar inventario, incluso sin conexión a internet.

Consulta `docs/PROYECTO.md` para conocer los requisitos y el alcance.

Consulta `docs/ARQUITECTURA.md` antes de tomar decisiones técnicas o modificar la estructura del sistema.

## 2. Reglas generales

- Respeta el alcance definido en la documentación.
- No agregues funcionalidades que no hayan sido solicitadas.
- Prioriza soluciones sencillas, mantenibles y funcionales.
- Evita sobreingeniería y abstracciones innecesarias.
- Mantén separadas las responsabilidades de cada módulo.
- No dupliques lógica de negocio.
- Utiliza TypeScript y conserva un tipado estricto.
- Utiliza dependencias con versiones fijas y mantén actualizado el lockfile.
- No inventes resultados de pruebas ni declares terminadas funciones que no se hayan comprobado.

## 3. Diseño y experiencia de usuario

La aplicación debe sentirse como una herramienta creada específicamente para un puesto de elotes, no como una plantilla administrativa genérica.

Reglas:

- Priorizar la velocidad de captura y cobro.
- Diseñar pensando en un vendedor que utiliza el dispositivo mientras atiende clientes.
- Utilizar botones táctiles grandes y fáciles de identificar.
- Evitar pantallas saturadas y navegación innecesaria.
- No abusar de tarjetas, sombras, bordes redondeados o gradientes.
- Evitar los diseños genéricos de dashboards generados por IA.
- Mantener consistencia en colores, tipografías, espacios e iconografía.
- Mostrar claramente el total del pedido.
- Informar visualmente el estado de conexión y sincronización.
- Proporcionar retroalimentación clara ante errores y operaciones exitosas.

Consultar los criterios visuales definidos en `docs/PROYECTO.md`.

No modificar arbitrariamente la identidad visual una vez establecida.

## 4. Persistencia y funcionamiento offline

- SQLite local es la fuente inmediata de persistencia para las operaciones de la aplicación.
- Guardar primero los pedidos y movimientos localmente.
- Ninguna operación de venta debe depender de que exista conexión a internet.
- Generar UUID en el dispositivo para identificar pedidos y movimientos.
- Mantener una cola persistente de sincronización.
- No eliminar operaciones pendientes ante errores de conexión.
- Evitar registros duplicados mediante operaciones idempotentes.
- Utilizar transacciones para mantener la consistencia de pedidos, cobros e inventario.
- No marcar una operación como sincronizada hasta recibir confirmación válida del servidor.

## 5. Seguridad y validación

- Validar los datos tanto en el cliente como en el backend.
- No confiar en los totales enviados por el cliente sin verificarlos.
- No almacenar datos de tarjetas bancarias.
- No incluir contraseñas, secretos ni credenciales en el código.
- Utilizar variables de entorno para la configuración sensible.
- Manejar los errores sin exponer información interna innecesaria.

## 6. Pruebas y calidad

- Crear pruebas unitarias para la lógica del backend.
- Crear pruebas de integración para las rutas de la API.
- Probar escenarios sin conexión y recuperación de conexión.
- Comprobar que los reintentos no generen pedidos duplicados.
- Comprobar que los movimientos de inventario sean consistentes.
- Mantener como objetivo una cobertura mínima del 80 % en el backend.
- Documentar cualquier prueba que no pueda ejecutarse.

## 7. Forma de trabajo

Desarrollar el proyecto por etapas:

1. Estructura y modelo de datos.
2. Backend y API.
3. Aplicación Android.
4. Funcionamiento offline y sincronización.
5. Pruebas y documentación.

Antes de comenzar cada etapa:

- Revisar los archivos existentes.
- Revisar los requisitos relacionados.
- Identificar dependencias y posibles problemas.

Durante el desarrollo:

- Trabajar únicamente en la etapa solicitada.
- No sobrescribir código funcional sin justificación.
- Evitar modificaciones innecesarias en otros módulos.
- Ejecutar las pruebas correspondientes.
- Explicar brevemente los archivos creados o modificados.

Al finalizar cada etapa:

- Informar qué se implementó.
- Informar qué pruebas se ejecutaron y sus resultados.
- Identificar problemas pendientes.
- No avanzar automáticamente a la siguiente etapa sin autorización.

## 8. Prioridad de decisiones

Si existe alguna contradicción, seguir este orden:

1. Requisitos expresos del usuario.
2. `docs/PROYECTO.md`.
3. `docs/ARQUITECTURA.md`.
4. Estas instrucciones generales.

Si falta información importante, preguntar antes de inventar una regla de negocio.

