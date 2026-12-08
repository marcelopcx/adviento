# Conectar la app de la tienda a tu propio servidor

La app **Adviento** de App Store y Google Play puede usar tu propio servidor de Supabase en lugar del servidor
alojado. En un servidor propio crear calendarios es gratis y no hace falta compilar nada: solo necesitas una
**clave de conexión**.

La clave de conexión es un texto largo que empieza por `ADV1.` y le dice a la app a qué servidor conectarse.

## Si alguien te dio la clave

1. Abre Adviento y entra en **Servidor → Servidor propio → Tengo mi clave**.
2. Pega la clave completa. La app comprueba que el servidor responde antes de guardarla.
3. Entra con el código de 6 letras del calendario que te prepararon, o crea tu cuenta para armar los tuyos.

## Si quieres montar tu servidor

### 1. Prepara la base de datos

1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. Abre **SQL Editor**, pega todo el contenido de [`supabase/adviento.sql`](../supabase/adviento.sql) y pulsa **Run**.
3. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins**. Así puede entrar quien recibe
   el calendario sin crear una cuenta.

### 2. Genera la clave

Necesitas [Node.js](https://nodejs.org) 20 o superior.

```bash
git clone https://github.com/marcelopcx/adviento.git
cd adviento
cp .env.example .env
```

Abre `.env` y pega los datos de tu proyecto. Están en **Project Settings → API** de Supabase:

```
EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=tu-clave-publicable
```

Después ejecuta:

```bash
node scripts/connection-key.mjs
```

Copia el texto que empieza por `ADV1.` y pégalo en la app, como se explica arriba.

> Usa siempre la clave **publicable** (anon). El script y la app rechazan la clave secreta (`service_role` o
> `sb_secret_…`), porque da control total del servidor.

Comparte la clave solo con quien vaya a usar tu servidor. Además de la clave, cada persona necesita el código del
calendario que le prepares.
