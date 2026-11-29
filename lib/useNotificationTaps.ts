import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import './notifications';

/** Al tocar la notificación, abrir directamente el regalo de ese día. */
export function useNotificationTaps() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const data = response?.notification.request.content.data as { calendarId?: string; day?: number } | undefined;
    if (!data?.calendarId || !data.day) return;
    router.push({ pathname: '/c/[id]', params: { id: data.calendarId } });
    router.push({ pathname: '/c/[id]/[day]', params: { id: data.calendarId, day: String(data.day) } });
  }, [response]);
}
