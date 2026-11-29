# Adviento

Calendario de adviento digital. Quien lo crea llena cada día con un regalo (carta, foto, video, audio o cupón) y la persona que lo recibe abre con un código un regalo por día.

- **App** (iOS, Android y web): Expo + Expo Router. La misma app sirve para crear calendarios (con cuenta de correo) y para recibirlos (sin cuenta, solo con el código).
- **Servidor**: Supabase (Postgres, autenticación y almacenamiento). La base de datos se encarga del bloqueo por día: un regalo que aún no toca no se puede leer ni descargar aunque alguien modifique la app.

## Configuración (una sola vez)

1. Crea un proyecto en https://supabase.com.
2. En **SQL Editor**, pega y ejecuta en orden los archivos de `supabase/migrations/` (`0001_init.sql`, `0002_mosaico.sql`).
3. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins**. Para pruebas puedes desactivar "Confirm email".
4. Copia `.env.example` a `.env` y pon la URL y la anon key (en **Project Settings → API**).

## Desarrollo

```bash
npm install
npx expo start        # luego i (iOS), a (Android) o w (web)
```

El panel para crear calendarios también funciona en el navegador (`w`).

## Sonidos

`assets/sounds/` se genera con `python3 scripts/make_sounds.py` (síntesis propia; la música es «Jingle Bells», de dominio público) . `open.wav` se convierte con `afconvert -f m4af -d aac open.wav open.m4a`; `music.wav` se deja en WAV porque AAC añade silencio al inicio y al final y el bucle se notaría.

## Instalarla en un teléfono

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build -p android --profile preview   # APK instalable directamente
npx eas-cli@latest build -p ios                         # requiere cuenta Apple Developer → TestFlight
```

## Hoja de ruta comercial

- Plantillas (adviento, cuenta regresiva para un cumpleaños o aniversario, San Valentín).
- Plan gratis con texto y fotos, y plan de pago con video y audio (RevenueCat).
- Calendarios compartidos entre varios creadores.
- Límites de tamaño por archivo y compresión de video.
- Política de privacidad y borrado de cuenta (obligatorios en las tiendas).
