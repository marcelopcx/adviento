import { Linking, Platform } from 'react-native';

/**
 * Abre WhatsApp con el mensaje para reclamar un cupón (sin contacto: quien reclama elige a quién se lo manda).
 */
export async function claimCoupon(gift: { title: string | null; coupon_code: string | null }) {
  // El título solo se repite si dice algo distinto de lo que vale el cupón
  const same = (gift.title ?? '').trim().toLowerCase() === (gift.coupon_code ?? '').trim().toLowerCase();
  const what = gift.title && gift.coupon_code && !same ? ` (${gift.title})` : '';
  const text = `¡Hola! 🎁 Quiero reclamar mi cupón${what}:\n${gift.coupon_code || gift.title || ''}`.trim();
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else await Linking.openURL(url);
}
