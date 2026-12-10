import { toIsoDate } from '../../core/labels';

/** Monday of the week that holds the date (weeks run Monday to Sunday, Sri Lanka time). */
export function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - offset);
  return monday;
}

/** Monday of last week, the week the weekly payout run settles. */
export function lastWeekStart(today: Date = new Date()): Date {
  const monday = mondayOf(today);
  monday.setDate(monday.getDate() - 7);
  return monday;
}

/** yyyy-MM-dd of the Monday of the week that holds the date. */
export function weekStartIso(date: Date): string {
  return toIsoDate(mondayOf(date));
}

/** True when the week that starts on this Monday has ended (Sunday is over). */
export function weekIsOver(monday: Date, today: Date = new Date()): boolean {
  const nextMonday = new Date(monday);
  nextMonday.setDate(monday.getDate() + 7);
  return nextMonday <= new Date(today.getFullYear(), today.getMonth(), today.getDate());
}
