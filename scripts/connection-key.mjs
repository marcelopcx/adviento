// Genera la «clave de conexión» de tu servidor a partir del archivo .env
// Uso: node scripts/connection-key.mjs
import fs from 'node:fs';

const env = Object.fromEntries(fs.readFileSync('.env', 'utf8').split('\n')
  .filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => l.split(/=(.*)/s).slice(0, 2).map((x) => x.trim())));
const url = env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '');
const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY en .env');
const role = key.split('.')[1] ? JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role : '';
if (key.startsWith('sb_secret_') || role === 'service_role') throw new Error('Esa es la clave SECRETA. Usa la publicable (anon).');
console.log('ADV1.' + Buffer.from(JSON.stringify({ u: url, k: key })).toString('base64url'));
