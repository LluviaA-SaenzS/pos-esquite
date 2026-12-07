# El Esquite de Otito

Punto de venta Android offline-first para pedidos de elotes preparados. Requisitos y alcance: [docs/PROYECTO.md](docs/PROYECTO.md). Decisiones técnicas: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Backend

Requisitos: Node.js 24 o posterior y npm.

Desde `apps/backend`:

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

La primera ejecución crea `data/esquite.sqlite` y carga el catálogo, recetas y existencias ilustrativas. Configura `PORT` y `DATABASE_PATH` en `.env` si necesitas otros valores. Para compilar y ejecutar la versión compilada:

```powershell
npm run build
npm start
```

Rutas disponibles:

- `GET /health`
- `GET /catalog`
- `POST /catalog/products`, `PATCH /catalog/products/:id`, `DELETE /catalog/products/:id`
- `PUT /catalog/products/:id/recetas`, `PUT /catalog/options/:id/recetas`
- `GET /inventario`, `POST /inventario/movimientos`
- `POST /sync/ventas`
- `GET /pedidos`, `GET /pedidos/:id`

El backend no debe desplegarse en un entorno con sistema de archivos efímero: SQLite debe apuntar a almacenamiento persistente. Fuera del entorno local debe servirse mediante HTTPS.

## Aplicación Android

El cliente Expo está en [apps/mobile](apps/mobile/README.md). Ejecuta la API primero y después inicia la app desde `apps/mobile` con `npm ci` y `npm start`. El catálogo, recetas y existencias iniciales son datos de demostración.

## Diseño

Los recursos gráficos de referencia están en `design/`; la app Android toma su paleta de `docs/PROYECTO.md`.
