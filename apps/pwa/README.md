# PWA de El Esquite de Otito

Aplicación web instalable (PWA) para la demostración del punto de venta. No usa Expo ni necesita backend.

## Desarrollo local

Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Para crear y revisar la versión de publicación:

```powershell
npm run build
npm run preview
```

## Vercel

Importa el repositorio y establece **Root Directory** como `apps/pwa`. `vercel.json` ya configura instalación, compilación y carpeta `dist`. No requiere variables de entorno.

Para instalarla como app en Android, abre el dominio publicado con Chrome y elige **Instalar aplicación** o **Agregar a pantalla principal**. La primera visita debe hacerse con internet; después la interfaz y sus imágenes se guardan para abrirse offline.

## Datos de demostración

Catálogo, existencias, ventas y ajustes se guardan localmente en `localStorage` del navegador. Por privacidad y alcance de demo, estos datos no se comparten con otros dispositivos y se pierden al borrar los datos del sitio. El catálogo y el inventario inicial se cargan desde `src/catalogSeed.ts`.

La PWA guarda en una venta el pedido, el método de pago y el descuento del inventario en una única actualización del almacenamiento local. Esta versión web no sincroniza con la API anterior. Para compartir datos entre varios dispositivos o conservarlos en una cuenta, la siguiente etapa sería sustituir este almacenamiento por Supabase.
