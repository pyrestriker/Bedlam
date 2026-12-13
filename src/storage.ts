import { ALL_SOUND_IDS, SOUNDS, type SoundId } from './sounds';
import type { Alarm, RepeatMode, StopwatchItem, ThemeChoice, TimerItem } from './types';

const ALARMS_KEY = 'shuffle-alarm/alarms/v1';
const TIMERS_KEY = 'shuffle-alarm/timers/v1';
const STOPWATCHES_KEY = 'shuffle-alarm/stopwatches/v1';
const VOLUME_KEY = 'shuffle-alarm/volume/v1';
const SNOOZE_KEY = 'shuffle-alarm/snooze/v1';
const THEME_KEY = 'shuffle-alarm/theme/v1';

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function normalizeSoundIds(value: unknown): SoundId[] {
  if (!Array.isArray(value)) return [...ALL_SOUND_IDS];
  const valid = value.filter((id): id is SoundId => typeof id === 'string' && id in SOUNDS);
  const unique = [...new Set(valid)];
  return unique.length > 0 ? unique : [...ALL_SOUND_IDS];
}

function soundOrFallback(value: unknown, fallback: SoundId): SoundId {
  return typeof value === 'string' && value in SOUNDS ? (value as SoundId) : fallback;
}

function repeatOrFallback(value: unknown): RepeatMode {
  return value === 'monthDays' || value === 'monthWeek' || value === 'yearly' ? value : 'weekly';
}

function normalizeAlarm(value: unknown): Alarm | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || raw.id.length === 0) return null;

  const hour = clampInt(raw.hour, 0, 23, 0);
  const minute = clampInt(raw.minute, 0, 59, 0);
  const days = Array.isArray(raw.days)
    ? [...new Set(raw.days.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6))]
    : [];
  const monthDays = Array.isArray(raw.monthDays)
    ? [
        ...new Set(
          raw.monthDays.filter((d): d is number => typeof d === 'number' && d >= 1 && d <= 31),
        ),
      ].sort((a, b) => a - b)
    : [];
  const rawWeek = (raw.monthWeek ?? {}) as Record<string, unknown>;
  const rawYear = (raw.yearDate ?? {}) as Record<string, unknown>;
  const mode =
    raw.mode === 'cycle' || raw.mode === 'single' ? raw.mode : ('shuffle' as const);
  const cursor = typeof raw.cursor === 'number' && raw.cursor >= 0 ? Math.floor(raw.cursor) : 0;

  return {
    id: raw.id,
    label: typeof raw.label === 'string' ? raw.label : '',
    hour,
    minute,
    days,
    onceDate: typeof raw.onceDate === 'string' ? raw.onceDate : undefined,
    repeat: repeatOrFallback(raw.repeat),
    monthDays,
    monthWeek: {
      week: clampInt(rawWeek.week, 1, 5, 1),
      day: clampInt(rawWeek.day, 0, 6, 1),
    },
    yearDate: {
      month: clampInt(rawYear.month, 0, 11, 0),
      day: clampInt(rawYear.day, 1, 31, 1),
    },
    mode,
    pool: normalizeSoundIds(raw.pool),
    ringMode:
      raw.ringMode === 'cycle' || raw.ringMode === 'shuffle' ? raw.ringMode : ('same' as const),
    enabled: raw.enabled !== false,
    cursor,
    lastSound:
      typeof raw.lastSound === 'string' && raw.lastSound in SOUNDS
        ? (raw.lastSound as SoundId)
        : undefined,
    lastFiredAt: typeof raw.lastFiredAt === 'number' ? raw.lastFiredAt : undefined,
    snoozeUntil: typeof raw.snoozeUntil === 'number' ? raw.snoozeUntil : undefined,
  };
}

function normalizeTimer(value: unknown): TimerItem | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || raw.id.length === 0) return null;

  const duration =
    typeof raw.duration === 'number' && raw.duration > 0 ? Math.floor(raw.duration) : 300_000;
  const status =
    raw.status === 'running' || raw.status === 'done' ? raw.status : ('paused' as const);
  const endsAt = typeof raw.endsAt === 'number' ? raw.endsAt : undefined;
  const safeStatus = status === 'running' && endsAt === undefined ? ('paused' as const) : status;

  return {
    id: raw.id,
    label: typeof raw.label === 'string' ? raw.label : '',
    duration,
    remaining:
      typeof raw.remaining === 'number' && raw.remaining >= 0
        ? Math.floor(raw.remaining)
        : duration,
    endsAt: safeStatus === 'running' ? endsAt : undefined,
    status: safeStatus,
    soundId: soundOrFallback(raw.soundId, 'chime'),
    finishedAt: typeof raw.finishedAt === 'number' ? raw.finishedAt : undefined,
  };
}

function normalizeStopwatch(value: unknown): StopwatchItem | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || raw.id.length === 0) return null;

  const status = raw.status === 'running' ? 'running' : ('paused' as const);
  const startedAt = typeof raw.startedAt === 'number' ? raw.startedAt : undefined;
  const laps = Array.isArray(raw.laps)
    ? raw.laps.filter((lap): lap is number => typeof lap === 'number' && lap >= 0)
    : [];

  return {
    id: raw.id,
    label: typeof raw.label === 'string' ? raw.label : '',
    status: status === 'running' && startedAt === undefined ? 'paused' : status,
    startedAt: status === 'running' ? startedAt : undefined,
    elapsed: typeof raw.elapsed === 'number' && raw.elapsed >= 0 ? Math.floor(raw.elapsed) : 0,
    laps,
  };
}

function loadList<T>(key: string, normalize: (value: unknown) => T | null): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalize).filter((item): item is T => item !== null);
  } catch {
    return [];
  }
}

function saveList(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be full or blocked */
  }
}

export function loadAlarms(): Alarm[] {
  return loadList(ALARMS_KEY, normalizeAlarm);
}

export function saveAlarms(alarms: Alarm[]): void {
  saveList(ALARMS_KEY, alarms);
}

export function loadTimers(): TimerItem[] {
  return loadList(TIMERS_KEY, normalizeTimer);
}

export function saveTimers(timers: TimerItem[]): void {
  saveList(TIMERS_KEY, timers);
}

export function loadStopwatches(): StopwatchItem[] {
  return loadList(STOPWATCHES_KEY, normalizeStopwatch);
}

export function saveStopwatches(stopwatches: StopwatchItem[]): void {
  saveList(STOPWATCHES_KEY, stopwatches);
}

export function loadVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY);
    const value = raw === null ? NaN : Number(raw);
    if (!Number.isFinite(value)) return 0.7;
    return Math.min(1, Math.max(0.1, value));
  } catch {
    return 0.7;
  }
}

export function saveVolume(volume: number): void {
  try {
    window.localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    /* ignore */
  }
}

export function loadSnoozeMinutes(): number {
  try {
    const raw = window.localStorage.getItem(SNOOZE_KEY);
    return clampInt(raw === null ? NaN : Number(raw), 1, 60, 5);
  } catch {
    return 5;
  }
}

export function saveSnoozeMinutes(minutes: number): void {
  try {
    window.localStorage.setItem(SNOOZE_KEY, String(minutes));
  } catch {
    /* ignore */
  }
}

export function loadTheme(): ThemeChoice {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return raw === 'dark' || raw === 'light' ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function saveTheme(theme: ThemeChoice): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

/** Which saved list changed in another tab. */
export type StorageKind = 'alarms' | 'timers' | 'stopwatches' | 'volume' | 'snooze' | 'theme';

const WATCHED_KEYS: Record<string, StorageKind> = {
  [ALARMS_KEY]: 'alarms',
  [TIMERS_KEY]: 'timers',
  [STOPWATCHES_KEY]: 'stopwatches',
  [VOLUME_KEY]: 'volume',
  [SNOOZE_KEY]: 'snooze',
  [THEME_KEY]: 'theme',
};

/** Calls back when another tab writes one of our keys. */
export function subscribeStorage(callback: (kind: StorageKind) => void): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === null) {
      callback('alarms');
      return;
    }
    const kind = WATCHED_KEYS[event.key];
    if (kind) callback(kind);
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
