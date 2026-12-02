import type { TileSpec } from './mosaic';

export type GiftKind = 'text' | 'photo' | 'video' | 'audio' | 'coupon' | 'physical';

export type Calendar = {
  id: string;
  owner_id: string;
  title: string;
  recipient_name: string | null;
  start_date: string;
  days: number;
  timezone: string;
  share_code: string;
  layout_mode: 'random' | 'manual';
  layout_seed: number;
  layout: TileSpec[] | null;
  logo_path: string | null;
  theme: string | null;
};

export type Gift = {
  id: string;
  calendar_id: string;
  day: number;
  kind: GiftKind;
  title: string | null;
  message: string | null;
  media_path: string | null;
  coupon_code: string | null; // cupón: «vale por…»; regalo físico: qué es
  hint: string | null;        // regalo físico: dónde encontrarlo o cómo se entrega
};

export type CalendarDay = {
  day: number;
  unlocked: boolean;
  has_gift: boolean;
  opened: boolean;
  unlocks_at: string;
};

export const KIND_LABEL: Record<GiftKind, string> = {
  text: 'Carta',
  photo: 'Foto',
  video: 'Video',
  audio: 'Audio',
  coupon: 'Cupón',
  physical: 'Regalo físico',
};
