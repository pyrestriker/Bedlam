import type { RingMode, SoundId } from './sounds';

export type SoundMode = 'single' | 'shuffle' | 'cycle';

/** System follows the operating system light or dark setting. */
export type ThemeChoice = 'system' | 'dark' | 'light';

/** How an alarm repeats. Weekly covers "once" when no days are picked. */
export type RepeatMode = 'weekly' | 'monthDays' | 'monthWeek' | 'yearly';

/** Week 1-4, or 5 for the last one. Day 0 = Sunday. */
export interface MonthWeek {
  week: number;
  day: number;
}

/** Month 0-11, day 1-31. */
export interface YearDate {
  month: number;
  day: number;
}

export interface Alarm {
  id: string;
  label: string;
  /** 0-23 */
  hour: number;
  /** 0-59 */
  minute: number;
  /** 0 = Sunday ... 6 = Saturday. Empty means a one-time alarm. */
  days: number[];
  /** Local date (YYYY-MM-DD) for one-time alarms. */
  onceDate?: string;
  repeat: RepeatMode;
  /** Days of the month, 1-31, for the monthDays mode. */
  monthDays: number[];
  /** One weekday in one week of the month, for the monthWeek mode. */
  monthWeek: MonthWeek;
  /** One date each year, for the yearly mode. */
  yearDate: YearDate;
  mode: SoundMode;
  pool: SoundId[];
  /** How the sound changes while this alarm rings. Missing means "same". */
  ringMode?: RingMode;
  enabled: boolean;
  /** Next position for cycle mode. */
  cursor: number;
  lastSound?: SoundId;
  /** Epoch ms of the last scheduled occurrence that the app handled. */
  lastFiredAt?: number;
  /** Epoch ms when a snoozed alarm rings again. */
  snoozeUntil?: number;
}

export type TimerStatus = 'running' | 'paused' | 'done';

export interface TimerItem {
  id: string;
  label: string;
  /** Full length in ms. */
  duration: number;
  /** Remaining ms, used when paused or done. */
  remaining: number;
  /** Epoch ms when a running timer will finish. */
  endsAt?: number;
  status: TimerStatus;
  soundId: SoundId;
  finishedAt?: number;
}

export type StopwatchStatus = 'running' | 'paused';

export interface StopwatchItem {
  id: string;
  label: string;
  status: StopwatchStatus;
  /** Epoch ms when the current run began. */
  startedAt?: number;
  /** Elapsed ms from earlier runs. */
  elapsed: number;
  /** Elapsed ms at each lap, oldest first. */
  laps: number[];
}
