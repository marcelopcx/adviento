import { supabase } from '@/lib/supabase';

/**
 * Vista previa del creador: qué días abrió quien entró con el código (excluye las aperturas del propio
 * creador) y cuántas personas han entrado. Solo el dueño del calendario puede consultar esto (RLS).
 */
export async function recipientOpenedDays(calendarId: string): Promise<{ days: Set<number>; members: number }> {
  const { data: me } = await supabase.auth.getUser();
  const [{ data: gifts }, { data: members }] = await Promise.all([
    supabase.from('gifts').select('id, day').eq('calendar_id', calendarId),
    supabase.from('calendar_members').select('user_id').eq('calendar_id', calendarId),
  ]);
  const others = (members ?? []).map((m) => m.user_id).filter((u) => u !== me.user?.id);
  if (!others.length || !gifts?.length) return { days: new Set(), members: others.length };
  const { data: opens } = await supabase.from('gift_opens').select('gift_id')
    .in('gift_id', gifts.map((g) => g.id)).in('user_id', others);
  const opened = new Set((opens ?? []).map((o) => o.gift_id));
  return { days: new Set(gifts.filter((g) => opened.has(g.id)).map((g) => g.day)), members: others.length };
}
