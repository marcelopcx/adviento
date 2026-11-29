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

/**
 * Programa en el propio teléfono una notificación por cada día que todavía no se ha abierto.
 * Son notificaciones locales: funcionan sin conexión y no necesitan servidor de push.
 * Cada vez que se llama, borra las del calendario y las vuelve a crear.
 */
export async function scheduleDailyReminders(calendarId: string, title: string, days: CalendarDay[]) {
  if (Platform.OS === 'web') return;

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily', {
      name: 'Regalo del día',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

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
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(new Date(d.unlocks_at).getTime() + 8 * 3_600_000), // 8:00 a. m. del día
        channelId: 'daily',
      },
    });
  }
}
