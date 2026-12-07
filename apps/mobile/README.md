# Aplicación Android

Cliente Android offline-first construido con Expo, React Native, TypeScript y SQLite.

## Desarrollo

1. En `apps/backend`, ejecuta `npm ci` y `npm run dev` para iniciar la API.
2. En `apps/mobile`, copia `.env.example` a `.env` y configura `EXPO_PUBLIC_API_URL`:
   - Emulador Android: `http://10.0.2.2:3000`
   - Teléfono físico: `http://<IP-LAN-del-equipo>:3000` en la misma red Wi-Fi.
3. Ejecuta `npm ci` y `npm start`; abre el proyecto con Expo Go o un development build compatible.

La primera ejecución crea la base `esquite-otito.db` en el dispositivo y carga catálogo, recetas e inventario ilustrativos. Las ventas y ajustes de inventario se guardan primero en SQLite y se sincronizan cuando la API vuelve a estar disponible.

## Vista web para demostración

Ejecuta `npm run preview:web` y abre `http://localhost:4173`. La copia web guarda datos en el almacenamiento local del navegador; es independiente de la base del teléfono.

### Publicar esta demostración en Vercel

Importa el repositorio y selecciona `apps/mobile` como **Root Directory**. `vercel.json` ya define el comando de build, la carpeta `dist` y los headers que SQLite Web necesita. No agregues `EXPO_PUBLIC_API_URL` para la demostración local en navegador; las ventas se guardarán en ese navegador y no intentarán sincronizar con un servidor.

La pantalla Catálogo agrega y activa/desactiva productos localmente. Los cambios quedan en la cola offline y se envían al backend junto con la receta del producto cuando hay conexión.

## Comprobaciones

```powershell
npx tsc --noEmit
npx eslint src --max-warnings 0
```

Para generar el APK de demostración (instalable directamente, sin Expo Go), inicia sesión en Expo y ejecuta `npx eas-cli@latest build --platform android --profile preview`. EAS lo compila y firma en la nube. Un APK de producción para Play Store normalmente se publica como AAB, no como APK.
