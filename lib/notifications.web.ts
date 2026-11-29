import type { CalendarDay } from './types';

// En web no hay notificaciones locales.
export async function scheduleDailyReminders(_calendarId: string, _title: string, _days: CalendarDay[]) {}
