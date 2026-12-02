import type { CalendarDay } from './types';

// En web no hay notificaciones locales.
export async function scheduleDailyReminders(_calendarId: string, _title: string, _days: CalendarDay[]) {}

export async function sendTestReminder(_calendarId: string, _title: string, _day = 1): Promise<'ok' | 'denied' | 'unsupported'> {
  return 'unsupported';
}

export async function ensureNotificationPermission(): Promise<boolean> {
  return false;
}
