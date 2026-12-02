/** Evita que un toque hecho al desplazarse (o para frenar el desplazamiento) abra un regalo. */
let lastScroll = 0;
export function markScroll() { lastScroll = Date.now(); }
export function scrolledRecently(ms = 300) { return Date.now() - lastScroll < ms; }
