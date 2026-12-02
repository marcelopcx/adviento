/** Fechas de calendario como texto AAAA-MM-DD (sin horas ni zonas horarias). */
export const MAX_DAYS = 62;

export const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso: string, n: number) => { const d = toDate(iso); d.setDate(d.getDate() + n); return toIso(d); };
/** Número de días entre ambas fechas, contando las dos. */
export const span = (start: string, end: string) => Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000) + 1;
export const today = () => toIso(new Date());
export const niceDate = (iso: string) => toDate(iso).toLocaleDateString('es', { day: 'numeric', month: 'long' });
