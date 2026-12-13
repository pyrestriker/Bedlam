import type { Alarm } from './types';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const ORDINALS = ['', '1st', '2nd', '3rd', '4th'];

export function pad(value: number): string {
  return String(value).padStart(2, '0');
}

const HOUR12: boolean = (() => {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true;
  } catch {
    return false;
  }
})();

export function formatClock(hour: number, minute: number): string {
  if (!HOUR12) return `${pad(hour)}:${pad(minute)}`;
  try {
    return new Date(2000, 0, 1, hour, minute).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return `${pad(hour)}:${pad(minute)}`;
  }
}

/** Splits a formatted time into the digits and an AM/PM marker (empty in 24-hour locales). */
export function clockParts(hour: number, minute: number): { time: string; period: string } {
  const [time, period = ''] = formatClock(hour, minute).split(/\s/);
  return { time, period };
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timestampOf(date: string, hour: number, minute: number): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1, hour, minute, 0, 0).getTime();
}

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** True when this calendar day matches the alarm's repeat rule. */
export function matchesRepeat(alarm: Alarm, date: Date): boolean {
  switch (alarm.repeat) {
    case 'monthDays':
      return alarm.monthDays.includes(date.getDate());
    case 'monthWeek': {
      if (date.getDay() !== alarm.monthWeek.day) return false;
      const lastDay = lastDayOfMonth(date.getFullYear(), date.getMonth());
      const isLast = date.getDate() + 7 > lastDay;
      if (alarm.monthWeek.week === 5) return isLast;
      return Math.ceil(date.getDate() / 7) === alarm.monthWeek.week;
    }
    case 'yearly':
      return date.getMonth() === alarm.yearDate.month && date.getDate() === alarm.yearDate.day;
    default:
      return alarm.days.includes(date.getDay());
  }
}

/** A one-time weekly alarm uses a date instead of weekday picks. */
export function isOnce(alarm: Alarm): boolean {
  return alarm.repeat === 'weekly' && alarm.days.length === 0;
}

/** How far ahead to look for the next ring. Leap days need four years. */
function lookaheadDays(alarm: Alarm): number {
  if (isOnce(alarm)) return 0;
  if (alarm.repeat === 'yearly') return 1465;
  if (alarm.repeat === 'monthDays') return 70;
  if (alarm.repeat === 'monthWeek') return 40;
  return 8;
}

/** The next moment this alarm should ring, strictly after `now`. */
export function nextAt(alarm: Alarm, now: Date): number | null {
  if (isOnce(alarm)) {
    if (!alarm.onceDate) return null;
    const at = timestampOf(alarm.onceDate, alarm.hour, alarm.minute);
    return at > now.getTime() ? at : null;
  }

  const ms = now.getTime();
  const limit = lookaheadDays(alarm);
  for (let offset = 0; offset <= limit; offset++) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      alarm.hour,
      alarm.minute,
      0,
      0,
    );
    if (day.getTime() <= ms) continue;
    if (matchesRepeat(alarm, day)) return day.getTime();
  }
  return null;
}

/** The most recent moment this alarm should have rung, at or before `now`. */
export function latestDue(alarm: Alarm, now: Date): number | null {
  if (isOnce(alarm)) {
    if (!alarm.onceDate) return null;
    const at = timestampOf(alarm.onceDate, alarm.hour, alarm.minute);
    return at <= now.getTime() ? at : null;
  }

  const ms = now.getTime();
  const limit = lookaheadDays(alarm);
  for (let offset = 0; offset <= limit; offset++) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset,
      alarm.hour,
      alarm.minute,
      0,
      0,
    );
    if (day.getTime() > ms) continue;
    if (matchesRepeat(alarm, day)) return day.getTime();
  }
  return null;
}

/** The next occurrence of a one-time alarm, as a local date key. */
export function nextOnceDate(hour: number, minute: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return dateKey(target);
}

/** Short text for a list of days of the month, for example "Day 1, 15". */
export function monthDaysLabel(days: number[]): string {
  if (days.length === 0) return 'No days picked';
  return `Day ${[...days].sort((a, b) => a - b).join(', ')}`;
}

/** Text for the weekly repeat, or the one-time date. */
export function repeatLabel(alarm: Alarm): string {
  switch (alarm.repeat) {
    case 'monthDays':
      return monthDaysLabel(alarm.monthDays);
    case 'monthWeek': {
      const when =
        alarm.monthWeek.week === 5 ? 'last' : ORDINALS[alarm.monthWeek.week] || '1st';
      return `Every ${when} ${WEEKDAYS[alarm.monthWeek.day]}`;
    }
    case 'yearly': {
      const month = MONTHS[alarm.yearDate.month] || MONTHS[0];
      return `Every ${month} ${alarm.yearDate.day}`;
    }
    default:
      break;
  }

  if (alarm.days.length === 0) {
    if (!alarm.onceDate) return 'Once';
    const [year, month, day] = alarm.onceDate.split('-').map(Number);
    const date = new Date(year, (month ?? 1) - 1, day ?? 1);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  if (alarm.days.length === 7) return 'Every day';
  const sorted = [...alarm.days].sort();
  if (sorted.join() === [1, 2, 3, 4, 5].join()) return 'Weekdays';
  if (sorted.join() === [0, 6].join()) return 'Weekends';
  return sorted.map((day) => SHORT_DAYS[day]).join(', ');
}

export function dayLabel(timestamp: number, now: Date): string {
  const date = new Date(timestamp);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return WEEKDAYS[date.getDay()];
}

export function countdown(ms: number): string {
  if (ms <= 0) return 'now';
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return 'less than a minute';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function fullDate(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

export function formatTimer(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

export function formatStopwatch(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const hundredths = Math.floor((clamped % 1000) / 10);
  const base =
    hours > 0
      ? `${hours}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(minutes)}:${pad(seconds)}`;
  return `${base}.${pad(hundredths)}`;
}

export interface UpcomingAlarm {
  alarm: Alarm;
  at: number;
  snoozed: boolean;
}

/** The next alarm that will ring, including a snoozed alarm. */
export function nextEnabledAlarm(alarms: Alarm[], now: Date): UpcomingAlarm | null {
  const ms = now.getTime();
  let best: UpcomingAlarm | null = null;
  for (const alarm of alarms) {
    if (!alarm.enabled) continue;
    const snoozed = typeof alarm.snoozeUntil === 'number' && alarm.snoozeUntil > ms;
    const at = snoozed && alarm.snoozeUntil !== undefined ? alarm.snoozeUntil : nextAt(alarm, now);
    if (at === null) continue;
    if (best === null || at < best.at) best = { alarm, at, snoozed };
  }
  return best;
}

export function stopwatchElapsed(
  stopwatch: { elapsed: number; status: string; startedAt?: number },
  nowMs: number,
): number {
  if (stopwatch.status === 'running' && stopwatch.startedAt !== undefined) {
    return stopwatch.elapsed + Math.max(0, nowMs - stopwatch.startedAt);
  }
  return stopwatch.elapsed;
}
