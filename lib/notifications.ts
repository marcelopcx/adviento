import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { CalendarDay } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Canal de Android con sonido y vibración. Es nuevo ('daily' se creó sin sonido explícito y
// Android no deja cambiar un canal ya creado).
const CHANNEL = 'regalos';

/**
 * Pide el permiso de notificaciones (si aún no se concedió) y prepara el canal con sonido.
 * Se llama al entrar por primera vez a un calendario. Devuelve si hay permiso.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Regalo del día',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 250, 150, 250],
      enableVibrate: true,
    });
    await Notifications.deleteNotificationChannelAsync('daily').catch(() => {});
  }
  return true;
}

/**
 * Programa en el propio teléfono una notificación por cada día que todavía no se ha abierto.
 * Son notificaciones locales: funcionan sin conexión y no necesitan servidor de push.
 * Cada vez que se llama, borra las del calendario y las vuelve a crear.
 */
export async function scheduleDailyReminders(calendarId: string, title: string, days: CalendarDay[]) {
  if (Platform.OS === 'web') return;
  if (!(await ensureNotificationPermission())) return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled
    .filter((n) => n.content.data?.calendarId === calendarId)
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));

  const now = Date.now();
  // iOS permite como máximo 64 notificaciones programadas por app
  const upcoming = days.filter((d) => d.has_gift && new Date(d.unlocks_at).getTime() > now).slice(0, 60);

  for (const d of upcoming) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `🎁 ¡Ya puedes abrir el día ${d.day}!`,
        body: `Tu regalo de hoy en «${title}» te está esperando.`,
        data: { calendarId, day: d.day },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(new Date(d.unlocks_at).getTime() + 8 * 3_600_000), // 8:00 a. m. del día
        channelId: CHANNEL,
      },
    });
  }
}

/** Envía en unos segundos la misma notificación que recibirá la destinataria (para probar). */
export async function sendTestReminder(calendarId: string, title: string, day = 1): Promise<'ok' | 'denied' | 'unsupported'> {
  if (Platform.OS === 'web') return 'unsupported';
  if (!(await ensureNotificationPermission())) return 'denied';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `🎁 ¡Ya puedes abrir el día ${day}!`,
      body: `Tu regalo de hoy en «${title}» te está esperando.`,
      data: { calendarId, day },
      sound: 'default',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
  return 'ok';
}
