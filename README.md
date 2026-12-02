<p align="center">
  <img src="assets/images/icon.png" alt="Icono de Adviento" width="120">
</p>

<h1 align="center">Adviento</h1>

<p align="center">
  Calendario de adviento digital: <strong>un regalo cada día hasta Navidad</strong>.<br>
  App para iOS, Android y web hecha con Expo y Supabase.
</p>

Quien crea el calendario llena cada día con un regalo (carta, foto, video, audio, cupón o un regalo físico
escondido en casa) y la persona que lo recibe entra con un **código de 6 letras** y abre un regalo por día.
La base de datos se encarga del bloqueo: un regalo que todavía no toca no se puede leer ni descargar, aunque
alguien modifique la app.

| Inicio | Entrar con un código |
|---|---|
| ![Inicio](docs/img/inicio.png) | ![Entrar con un código](docs/img/codigo.png) |
| **El calendario** | **El regalo del día** |
| ![Calendario](docs/img/calendario.png) | ![Regalo cerrado](docs/img/regalo-cerrado.png) |
| **La apertura** | **El regalo abierto** |
| ![Apertura del regalo](docs/img/regalo-abriendo.png) | ![Regalo abierto](docs/img/regalo-abierto.png) |

## Características

<table width="100%">
<tr>
<td valign="top" width="65%">

- **Mosaico de regalos** de tamaños distintos, con papeles, cintas y escarcha dibujados en tiempo real con
  shaders de Skia. El orden es aleatorio, por día o a mano (mantén pulsado para mover).
- **Apertura tipo cofre**: la caja tiembla, la tapa sale disparada, la luz escapa y la tarjeta sube al centro,
  con sonido y música en bucle sin cortes. Solo la primera vez: después el regalo se muestra directamente.
- **Seis tipos de regalo**: carta, foto (con movimiento sutil), video, audio, cupón y regalo físico con una
  pista de dónde encontrarlo.
- **Cuenta regresiva** hasta el próximo regalo y **aviso diario** a las 8:00 con sonido.
- **Temas por calendario** (Noche, Nieve, Chimenea, Romántico), con título y logo propios.
- **Tormenta de nieve** mientras carga y como transición entre pantallas, sobre un único fondo que nunca parpadea.
- **Panel del creador** en la misma app (también en el navegador): días, regalos, aspecto y código para compartir.
- **Actualizaciones por internet** (EAS Update): los cambios de código llegan sin reinstalar.

</td>
<td valign="top" align="center" width="35%">
<img src="assets/images/splash-icon.png" alt="Símbolo de Adviento" width="220">
<br><sub>El símbolo: una caja vista desde arriba, partida en cuatro ventanas como un calendario,
con una ya abierta y una estrella por moño.</sub>
</td>
</tr>
</table>

## Cómo funciona

```mermaid
flowchart LR
  C["Creador<br>(correo y contraseña)"] -- "regalos, fotos, videos" --> S[("Supabase<br>Postgres + Storage")]
  S -- "código de 6 letras" --> D["Destinataria<br>(sesión anónima)"]
  D -- "join_calendar(código)" --> S
  S -- "calendar_days(): solo lo que ya se desbloqueó" --> D
```

- **Creadores**: cuenta con correo. Crean calendarios, suben archivos al bucket privado `gifts` y comparten el código.
- **Destinatarias**: entran sin cuenta (inicio de sesión anónimo) con el código (RPC `join_calendar`).
- **Bloqueo por día**: las políticas RLS y la función `calendar_days` solo dejan ver los regalos cuyo día ya llegó.
  Los archivos se sirven con URLs firmadas.
- **Avisos**: notificaciones locales programadas en el propio teléfono; no hace falta servidor de push.

## Configuración (una sola vez)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, ejecuta en orden los archivos de `supabase/migrations/`:
   `0001_init.sql`, `0002_mosaico.sql`, `0003_logo.sql`, `0004_regalo_fisico.sql` y `0005_temas.sql`.
3. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins**.
   Para pruebas puedes desactivar «Confirm email».
4. Copia `.env.example` a `.env` y pon la URL y la clave publicable (en **Project Settings → API**).

## Desarrollo

```bash
npm install
npx expo start -c        # luego a (Android), i (iOS) o w (web); o escanea el QR con Expo Go
```

En Expo Go se prueba todo menos el icono, el splash y el icono de notificación, que son nativos.

```bash
npx tsc --noEmit         # tipos
npx expo lint            # lint
```

## Compilar e instalar

**En el Mac** (Android con depuración USB activada):

```bash
npx expo prebuild --clean
npx expo run:android --variant release
npx expo run:ios --device --configuration Release      # requiere elegir tu Apple ID en Xcode
```

**En la nube con EAS** (APK para compartir con un enlace). Las variables `EXPO_PUBLIC_SUPABASE_URL` y
`EXPO_PUBLIC_SUPABASE_ANON_KEY` están registradas en EAS para los entornos `preview` y `production`.

```bash
npx eas-cli@latest build -p android --profile preview
```

**Actualizaciones sin reinstalar** (solo cambios de JavaScript; icono, splash, permisos o librerías nativas
requieren compilar de nuevo):

```bash
npx eas-cli@latest update --channel preview --message "Qué cambió"
```

## Identidad visual

| | |
|---|---|
| **Paleta** | Pino `#0B2418` · Baya `#B3261E` · Oro `#F2C66D` · Nieve `#F4F7FB` · Pergamino `#FBF4E4` · Noche `#0C0E10` |
| **Títulos** | Mountains of Christmas (solo títulos, nombres y momentos especiales) |
| **Texto** | Fuente del sistema (San Francisco / Roboto) |
| **Iconos** | Icons8, paquete Fluent Systems Regular (`icons8.json`) |
| **Fuentes del logo** | `assets/brand/` (SVG editables: símbolo, icono, fondo y versión monocroma) |

## Sonidos

`assets/sounds/` se genera con `python3 scripts/make_sounds.py`, con síntesis propia:

- `open.m4a`: arpa, ráfaga y acorde de celesta para la apertura. Se convierte con
  `afconvert -f m4af -d aac open.wav open.m4a`.
- `music.wav`: «Noche de paz» (1818, dominio público) en caja de música. Se deja en WAV porque AAC añade
  silencio al inicio y al final y el bucle se notaría.

## Estructura del proyecto

```
app/                  pantallas (Expo Router)
  index.tsx           inicio: decide si ir al calendario, al panel del creador o mostrar la portada
  join.tsx            entrar con un código
  mine.tsx            calendarios en los que entró la destinataria
  c/[id]/             calendario de la destinataria y apertura del regalo ([day].tsx)
  creator/            panel del creador: lista, calendario y editor de regalos
components/           mosaico, vista de regalos, escena (fondo y nieve globales), cuenta regresiva…
lib/                  Supabase, temas, mosaico, shaders, notificaciones, audio y navegación
supabase/migrations/  esquema, RLS, funciones y almacenamiento
assets/brand/         identidad visual en SVG
scripts/              generador de sonidos
eas.json              perfiles de compilación (preview = APK) y canales de actualización
```

## Hoja de ruta comercial

- Plantillas: cuenta regresiva para un cumpleaños, un aniversario o San Valentín.
- Plan gratis con texto y fotos, y plan de pago con video y audio (RevenueCat).
- Calendarios compartidos entre varios creadores.
- Límites de tamaño por archivo y compresión de video.
- Política de privacidad y borrado de cuenta (obligatorios en las tiendas).

---

<p align="center"><em>Dedicated to Javier Pérez (@kaucrow)</em></p>
