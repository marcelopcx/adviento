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

| Bienvenida | Entrar con un código |
|---|---|
| ![Bienvenida](docs/img/bienvenida.png) | ![Entrar con un código](docs/img/codigo.png) |
| **El calendario** | **El regalo del día** |
| ![Calendario](docs/img/calendario.png) | ![Regalo cerrado](docs/img/regalo-cerrado.png) |
| **La apertura** | **El regalo abierto** |
| ![Apertura del regalo](docs/img/regalo-abriendo.png) | ![Regalo abierto](docs/img/regalo-abierto.png) |

## Características

<table width="100%">
<tr>
<td valign="top" width="65%">

- **Regalos que se abren cada día**: carta, foto, video, audio, cupón o regalo físico, con una apertura animada.
- **Temporadas**: Navidad y San Valentín, cada una con sus colores, música y efectos.
- **Crear un calendario en 3 pasos**, desde la app o el navegador, y compartirlo con un código.
- **Cuenta regresiva y aviso diario** hasta el próximo regalo.
- **Código abierto**: funciona gratis con tu propio proyecto de Supabase.

</td>
<td valign="top" align="center" width="35%">
<img src="assets/images/splash-icon.png" alt="Símbolo de Adviento" width="220">
<br><sub>El símbolo: una caja vista desde arriba, partida en cuatro ventanas como un calendario,
con una ya abierta y una estrella por moño.</sub>
</td>
</tr>
</table>

## Cómo funciona

<p align="center"><img src="docs/diagramas/arquitectura.svg" alt="Arquitectura de Adviento: la app del creador y de la destinataria contra Supabase"></p>

<p align="center"><img src="docs/diagramas/bloqueo.svg" alt="Bloqueo por día: el servidor solo entrega el regalo si su día ya llegó"></p>


- **Creadores**: cuenta con correo. Crean calendarios, suben archivos al bucket privado `gifts` y comparten el código.
- **Destinatarias**: entran sin cuenta (inicio de sesión anónimo) con el código (RPC `join_calendar`).
- **Bloqueo por día**: las políticas RLS y la función `calendar_days` solo dejan ver los regalos cuyo día ya llegó.
  Los archivos se sirven con URLs firmadas.
- **Avisos**: notificaciones locales programadas en el propio teléfono; no hace falta servidor de push.

## Móntalo tú mismo

Adviento no tiene un servidor compartido: cada quien lo usa con **su propio proyecto de Supabase**, que en el
plan gratuito alcanza de sobra para un calendario. Necesitas:

- [Node.js](https://nodejs.org) 20 o superior.
- Una cuenta gratuita de [Supabase](https://supabase.com).
- Para probar en el teléfono, la app [Expo Go](https://expo.dev/go). Para instalarla como app propia, una cuenta
  gratuita de [Expo](https://expo.dev) (Android) o Xcode y un Apple ID (iPhone).

¿Solo quieres usar la app de App Store o Google Play con tu servidor? Sigue
[Conectar la app de la tienda](docs/clave-de-conexion.md): no hace falta compilar nada.

### 1. Prepara la base de datos

1. Crea un proyecto nuevo en Supabase.
2. Abre **SQL Editor**, pega todo el contenido de [`supabase/adviento.sql`](supabase/adviento.sql) y pulsa **Run**.
   Crea las tablas, las reglas de bloqueo por día y el almacenamiento de los regalos.
3. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins**: así entra quien recibe el
   calendario, sin crear cuenta. Si no quieres confirmar tu correo al registrarte, desactiva «Confirm email».

### 2. Descarga y conecta la app

```bash
git clone https://github.com/marcelopcx/adviento.git
cd adviento
npm install
cp .env.example .env
```

Abre `.env` y pega los datos de tu proyecto (están en **Project Settings → API** de Supabase):

```
EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=tu-clave-publicable
```

### 3. Pruébala

```bash
npx expo start -c
```

Escanea el QR con Expo Go, o pulsa `a` (emulador de Android), `i` (simulador de iOS) o `w` (navegador).
En Expo Go funciona todo salvo el icono, la pantalla de carga y el icono de las notificaciones, que solo aparecen
en una app compilada.

Crea una cuenta, arma tu calendario y comparte el código de 6 letras con la persona que lo va a recibir.

### 4. Instálala como app

Antes de compilar, **quita de `app.json` el bloque `updates` y `extra.eas.projectId`**: apuntan al proyecto de Expo
original. Cambia también `ios.bundleIdentifier` y `android.package` por un identificador tuyo
(por ejemplo `com.tunombre.adviento`). Luego vincula tu proyecto:

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

**Android (APK para compartir con un enlace)**, compilado en la nube de Expo. Sube antes las dos variables del
`.env` a tu proyecto, para el entorno `preview`:

```bash
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "https://tu-proyecto.supabase.co" --visibility plaintext
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "tu-clave-publicable" --visibility plaintext
npx eas-cli@latest build -p android --profile preview
```

Al terminar te da un enlace para descargar e instalar el APK.

**En tu computadora**, sin la nube (Android con depuración USB, o iPhone conectado a un Mac):

```bash
npx expo prebuild --clean
npx expo run:android --variant release
npx expo run:ios --device --configuration Release    # Xcode te pedirá elegir tu Apple ID para firmarla
```

**Actualizar sin reinstalar**: con EAS, los cambios de código llegan a las apps ya instaladas con
`npx eas-cli@latest update --channel preview --message "Qué cambió"`. Si cambias el icono, la pantalla de carga,
los permisos o alguna librería nativa, hay que compilar de nuevo.

### Para quien quiera modificarla

```bash
npx tsc --noEmit     # revisa los tipos
npx expo lint        # revisa el estilo
```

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
supabase/adviento.sql base de datos completa: esquema, RLS, funciones y almacenamiento
assets/brand/         identidad visual en SVG
scripts/              generador de sonidos
eas.json              perfiles de compilación (preview = APK)
```

## Licencia

[GNU AGPL v3](LICENSE). Puedes usarlo, modificarlo y alojarlo; si ofreces un servicio basado en él, debes
publicar también tus cambios.

Los iconos son [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) (MIT) y las
tipografías *Mountains of Christmas* y *Dancing Script* se usan bajo la licencia OFL.

---

<p align="center"><em>Dedicated to Javier Pérez (@kaucrow)</em></p>
