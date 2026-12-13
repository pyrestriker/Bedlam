import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlarmCard } from './components/AlarmCard';
import { AlarmEditor } from './components/AlarmEditor';
import { RingingScreen } from './components/RingingScreen';
import { SettingsSheet } from './components/SettingsSheet';
import { StopwatchCard } from './components/StopwatchCard';
import { TimerCard } from './components/TimerCard';
import { TimerDoneScreen } from './components/TimerDoneScreen';
import { TimerEditor, type TimerDraft } from './components/TimerEditor';
import {
  BedlamMark,
  BellIcon,
  PlusIcon,
  SettingsIcon,
  StopwatchIcon,
  TimerIcon,
  VolumeIcon,
} from './icons';
import {
  DEFAULT_SOUND,
  playPreview,
  Ringtone,
  SOUNDS,
  stopPreview,
  unlockAudio,
  type RingMode,
  type SoundId,
} from './sounds';
import {
  loadAlarms,
  loadSnoozeMinutes,
  loadStopwatches,
  loadTheme,
  loadTimers,
  loadVolume,
  saveAlarms,
  saveSnoozeMinutes,
  saveStopwatches,
  saveTheme,
  saveTimers,
  saveVolume,
  subscribeStorage,
} from './storage';
import {
  clockParts,
  countdown,
  dayLabel,
  formatClock,
  formatTimer,
  fullDate,
  isOnce,
  latestDue,
  nextEnabledAlarm,
  nextOnceDate,
  pad,
} from './time';
import type { Alarm, StopwatchItem, ThemeChoice, TimerItem } from './types';
import { enableNotifications, newId, notify, notifyPhone } from './util';

const CATCHUP_MS = 15 * 60 * 1000;
const PREVIEW_MS = 2400;
const TIMER_GRACE_MS = 5 * 60 * 1000;

const AUTHOR_URL = 'https://github.com/pyrestriker';
const RELEASES_URL = 'https://github.com/pyrestriker/Bedlam/releases/latest';
const KOFI_URL = 'https://ko-fi.com/acemccrank';

type View = 'alarms' | 'timers' | 'stopwatch';

type RingState =
  | {
      kind: 'alarm';
      alarmId: string;
      label: string;
      soundId: SoundId;
      pool: SoundId[];
      ringMode: RingMode;
    }
  | {
      kind: 'timer';
      timerId: string;
      label: string;
      soundId: SoundId;
      pool: SoundId[];
      ringMode: RingMode;
    };

function pickForAlarm(alarm: Alarm): { soundId: SoundId; cursor: number } {
  const pool = alarm.pool.length > 0 ? alarm.pool : [DEFAULT_SOUND];
  if (alarm.mode === 'single') {
    return { soundId: pool[0], cursor: alarm.cursor };
  }
  if (alarm.mode === 'cycle') {
    const index = alarm.cursor % pool.length;
    return { soundId: pool[index], cursor: (index + 1) % pool.length };
  }

  let soundId = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && soundId === alarm.lastSound) {
    const others = pool.filter((id) => id !== soundId);
    soundId = others[Math.floor(Math.random() * others.length)];
  }
  return { soundId, cursor: alarm.cursor };
}

export default function App() {
  const [alarms, setAlarms] = useState<Alarm[]>(loadAlarms);
  const [timers, setTimers] = useState<TimerItem[]>(loadTimers);
  const [stopwatches, setStopwatches] = useState<StopwatchItem[]>(loadStopwatches);
  const [view, setView] = useState<View>('alarms');
  const [now, setNow] = useState(() => new Date());
  const [volume, setVolume] = useState(loadVolume);
  const [snoozeMinutes, setSnoozeMinutes] = useState(loadSnoozeMinutes);
  const [theme, setTheme] = useState<ThemeChoice>(loadTheme);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [editor, setEditor] = useState<{ alarm: Alarm | null } | null>(null);
  const [timerEditor, setTimerEditor] = useState(false);
  const [ringing, setRinging] = useState<RingState | null>(null);
  const [preview, setPreview] = useState<{ alarmId: string; soundId: SoundId } | null>(null);

  const baseTitle = useRef(document.title);
  const ringtone = useRef<Ringtone | null>(null);
  const previewTimer = useRef<number | null>(null);
  const alarmsRef = useRef(alarms);
  const timersRef = useRef(timers);
  const stopwatchesRef = useRef(stopwatches);
  const ringingRef = useRef(ringing);
  const volumeRef = useRef(volume);

  useEffect(() => {
    alarmsRef.current = alarms;
  }, [alarms]);

  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  useEffect(() => {
    stopwatchesRef.current = stopwatches;
  }, [stopwatches]);

  useEffect(() => {
    ringingRef.current = ringing;
  }, [ringing]);

  useEffect(() => {
    volumeRef.current = volume;
    saveVolume(volume);
  }, [volume]);

  // The tab title shows the alert when notifications are blocked.
  useEffect(() => {
    if (ringing === null) {
      document.title = baseTitle.current;
      return;
    }
    document.title =
      ringing.kind === 'alarm'
        ? `Alarm: ${ringing.label || 'Bedlam'}`
        : `Timer: ${ringing.label || 'Timer'}`;
  }, [ringing]);

  useEffect(() => {
    saveAlarms(alarms);
  }, [alarms]);

  useEffect(() => {
    saveTimers(timers);
  }, [timers]);

  useEffect(() => {
    saveStopwatches(stopwatches);
  }, [stopwatches]);

  useEffect(() => {
    saveSnoozeMinutes(snoozeMinutes);
  }, [snoozeMinutes]);

  // The theme is a data attribute on <html>; the CSS picks the colours.
  useEffect(() => {
    saveTheme(theme);
    document.documentElement.dataset.theme = theme;

    const media = window.matchMedia('(prefers-color-scheme: light)');
    const applyMeta = () => {
      const light = theme === 'light' || (theme === 'system' && media.matches);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', light ? '#f5f2ec' : '#08090d');
    };
    applyMeta();
    if (theme !== 'system') return;
    media.addEventListener('change', applyMeta);
    return () => media.removeEventListener('change', applyMeta);
  }, [theme]);

  // Another tab changed the saved data: take its copy when it differs.
  useEffect(
    () =>
      subscribeStorage((kind) => {
        const replace = <T,>(next: T[], prev: T[]): T[] =>
          JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
        if (kind === 'alarms') setAlarms((prev) => replace(loadAlarms(), prev));
        if (kind === 'timers') setTimers((prev) => replace(loadTimers(), prev));
        if (kind === 'stopwatches') setStopwatches((prev) => replace(loadStopwatches(), prev));
        if (kind === 'volume') setVolume(loadVolume());
        if (kind === 'snooze') setSnoozeMinutes(loadSnoozeMinutes());
        if (kind === 'theme') setTheme(loadTheme());
      }),
    [],
  );

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      setAudioReady(true);
      enableNotifications();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    return () => {
      ringtone.current?.stop();
      stopPreview();
      if (previewTimer.current !== null) window.clearTimeout(previewTimer.current);
    };
  }, []);

  const clearPreview = useCallback(() => {
    if (previewTimer.current !== null) {
      window.clearTimeout(previewTimer.current);
      previewTimer.current = null;
    }
    stopPreview();
    setPreview(null);
  }, []);

  const startRing = useCallback(
    (alarm: Alarm, dueAt: number) => {
      const { soundId, cursor } = pickForAlarm(alarm);
      const pool = alarm.mode === 'single' ? [soundId] : alarm.pool.length > 0 ? alarm.pool : [soundId];
      const ringMode: RingMode = alarm.ringMode ?? 'same';
      clearPreview();
      ringtone.current?.stop();
      let player: Ringtone | null = null;
      try {
        player = new Ringtone(pool, volumeRef.current, ringMode);
        player.start();
      } catch {
        player = null;
      }
      ringtone.current = player;
      setSoundBlocked(player === null);
      setRinging({ kind: 'alarm', alarmId: alarm.id, label: alarm.label, soundId, pool, ringMode });
      notify('Alarm ringing', alarm.label || 'Alarm', 'shuffle-alarm');
      notifyPhone('Alarm: ' + (alarm.label || 'Bedlam'));
      setAlarms((prev) =>
        prev.map((item) =>
          item.id === alarm.id
            ? {
                ...item,
                lastFiredAt: dueAt,
                lastSound: soundId,
                cursor,
                snoozeUntil: undefined,
              }
            : item,
        ),
      );
    },
    [clearPreview],
  );

  const startTimerRing = useCallback(
    (timer: TimerItem) => {
      clearPreview();
      ringtone.current?.stop();
      let player: Ringtone | null = null;
      try {
        player = new Ringtone(timer.soundId, volumeRef.current);
        player.start();
      } catch {
        player = null;
      }
      ringtone.current = player;
      setSoundBlocked(player === null);
      setRinging({
        kind: 'timer',
        timerId: timer.id,
        label: timer.label,
        soundId: timer.soundId,
        pool: [timer.soundId],
        ringMode: 'same',
      });
      notify('Timer finished', timer.label || 'Timer', `shuffle-timer-${timer.id}`);
      notifyPhone('Timer finished: ' + (timer.label || 'Timer'));
    },
    [clearPreview],
  );

  useEffect(() => {
    const check = () => {
      const current = new Date();
      setNow(current);
      const ms = current.getTime();
      let alarmStarted = false;
      const activeAlert = ringingRef.current;
      const timerAlertShowing = activeAlert !== null && activeAlert.kind === 'timer';

      // An alarm always takes over from a finished timer's alert.
      if (activeAlert === null || timerAlertShowing) {
        for (const alarm of alarmsRef.current) {
          if (!alarm.enabled) continue;

          if (typeof alarm.snoozeUntil === 'number' && ms >= alarm.snoozeUntil) {
            startRing(alarm, alarm.snoozeUntil);
            alarmStarted = true;
            break;
          }

          const due = latestDue(alarm, current);
          if (due === null || due <= (alarm.lastFiredAt ?? 0)) continue;

          // Record the occurrence so a missed alarm does not ring later.
          setAlarms((prev) =>
            prev.map((item) => (item.id === alarm.id ? { ...item, lastFiredAt: due } : item)),
          );

          if (ms - due <= CATCHUP_MS) {
            startRing(alarm, due);
            alarmStarted = true;
            break;
          }
        }
      }

      const finished = timersRef.current.filter(
        (timer) =>
          timer.status === 'running' &&
          timer.endsAt !== undefined &&
          timer.endsAt <= ms,
      );

      if (finished.length > 0) {
        const ids = new Set(finished.map((timer) => timer.id));
        setTimers((prev) =>
          prev.map((timer) =>
            ids.has(timer.id)
              ? {
                  ...timer,
                  status: 'done',
                  remaining: 0,
                  endsAt: undefined,
                  finishedAt: ms,
                }
              : timer,
          ),
        );

        if (!ringingRef.current && !alarmStarted) {
          const fresh = finished
            .filter((timer) => ms - (timer.endsAt ?? ms) <= TIMER_GRACE_MS)
            .sort((a, b) => (b.endsAt ?? 0) - (a.endsAt ?? 0));
          if (fresh.length > 0) startTimerRing(fresh[0]);
        }
      }
    };

    check();
    const interval = window.setInterval(check, 1000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [startRing, startTimerRing]);

  const dismiss = useCallback(() => {
    ringtone.current?.stop();
    ringtone.current = null;
    setSoundBlocked(false);
    const current = ringingRef.current;
    setRinging(null);
    if (!current || current.kind !== 'alarm') return;
    setAlarms((prev) =>
      prev.map((item) => {
        if (item.id !== current.alarmId) return item;
        return isOnce(item) ? { ...item, enabled: false } : item;
      }),
    );
  }, []);

  const snooze = useCallback(() => {
    ringtone.current?.stop();
    ringtone.current = null;
    const current = ringingRef.current;
    setRinging(null);
    if (!current || current.kind !== 'alarm') return;
    setAlarms((prev) =>
      prev.map((item) =>
        item.id === current.alarmId
          ? { ...item, snoozeUntil: Date.now() + snoozeMinutes * 60_000 }
          : item,
      ),
    );
  }, [snoozeMinutes]);

  const stopTimerAlert = useCallback(() => {
    ringtone.current?.stop();
    ringtone.current = null;
    setSoundBlocked(false);
    setRinging(null);
  }, []);

  // The browser may block audio until a tap. This starts the alert sound again.
  const playAlertSound = useCallback(() => {
    const current = ringingRef.current;
    if (!current) return;
    unlockAudio();
    ringtone.current?.stop();
    try {
      const player = new Ringtone(current.pool, volumeRef.current, current.ringMode);
      player.start();
      ringtone.current = player;
      setSoundBlocked(false);
    } catch {
      setSoundBlocked(true);
    }
  }, []);

  const toggleAlarm = useCallback((id: string) => {
    setAlarms((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const enabled = !item.enabled;
        if (!enabled) return { ...item, enabled, snoozeUntil: undefined };
        if (isOnce(item)) {
          return {
            ...item,
            enabled,
            onceDate: nextOnceDate(item.hour, item.minute),
            lastFiredAt: Date.now(),
            snoozeUntil: undefined,
          };
        }
        return {
          ...item,
          enabled,
          onceDate: undefined,
          lastFiredAt: Date.now(),
          snoozeUntil: undefined,
        };
      }),
    );
  }, []);

  const saveAlarm = useCallback((next: Alarm) => {
    setAlarms((prev) => {
      const saved: Alarm = { ...next, lastFiredAt: Date.now() };
      const exists = prev.some((item) => item.id === next.id);
      return exists ? prev.map((item) => (item.id === next.id ? saved : item)) : [...prev, saved];
    });
    setEditor(null);
  }, []);

  const duplicateAlarm = useCallback((id: string) => {
    setAlarms((prev) => {
      const source = prev.find((item) => item.id === id);
      if (!source) return prev;
      return [
        ...prev,
        {
          ...source,
          id: newId('alarm'),
          label: source.label ? `${source.label} copy` : '',
          lastFiredAt: Date.now(),
          snoozeUntil: undefined,
        },
      ];
    });
  }, []);

  const deleteAlarm = useCallback((id: string) => {
    const current = ringingRef.current;
    if (current && current.kind === 'alarm' && current.alarmId === id) {
      ringtone.current?.stop();
      ringtone.current = null;
      setRinging(null);
    }
    setAlarms((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handlePreview = (alarm: Alarm) => {
    if (preview?.alarmId === alarm.id) {
      clearPreview();
      return;
    }
    const pool = alarm.pool.length > 0 ? alarm.pool : [DEFAULT_SOUND];
    const soundId =
      alarm.mode === 'single'
        ? pool[0]
        : alarm.mode === 'cycle'
          ? pool[alarm.cursor % pool.length]
          : pool[Math.floor(Math.random() * pool.length)];
    clearPreview();
    playPreview(soundId, volume);
    setPreview({ alarmId: alarm.id, soundId });
    previewTimer.current = window.setTimeout(() => {
      setPreview(null);
      previewTimer.current = null;
    }, PREVIEW_MS);
  };

  const addTimer = useCallback((draft: TimerDraft) => {
    const startedAt = Date.now();
    setTimers((prev) => [
      ...prev,
      {
        id: newId('timer'),
        label: draft.label,
        duration: draft.duration,
        remaining: draft.duration,
        endsAt: startedAt + draft.duration,
        status: 'running',
        soundId: draft.soundId,
      },
    ]);
    setTimerEditor(false);
  }, []);

  const toggleTimer = useCallback((id: string) => {
    const ms = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id) return timer;
        if (timer.status === 'running') {
          const remaining = Math.max(0, (timer.endsAt ?? ms) - ms);
          return { ...timer, status: 'paused', remaining, endsAt: undefined };
        }
        if (timer.status === 'done') return timer;
        const remaining = timer.remaining > 0 ? timer.remaining : timer.duration;
        return { ...timer, status: 'running', remaining, endsAt: ms + remaining };
      }),
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((timer) =>
        timer.id === id
          ? {
              ...timer,
              status: 'paused',
              remaining: timer.duration,
              endsAt: undefined,
              finishedAt: undefined,
            }
          : timer,
      ),
    );
  }, []);

  const addMinute = useCallback((id: string) => {
    const ms = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id || timer.status === 'done') return timer;
        if (timer.status === 'running') {
          return {
            ...timer,
            duration: timer.duration + 60_000,
            endsAt: (timer.endsAt ?? ms) + 60_000,
          };
        }
        return {
          ...timer,
          duration: timer.duration + 60_000,
          remaining: timer.remaining + 60_000,
        };
      }),
    );
  }, []);

  const restartTimer = useCallback(
    (id: string) => {
      setTimers((prev) =>
        prev.map((timer) =>
          timer.id === id
            ? {
                ...timer,
                status: 'running',
                remaining: timer.duration,
                endsAt: Date.now() + timer.duration,
                finishedAt: undefined,
              }
            : timer,
        ),
      );
      const current = ringingRef.current;
      if (current && current.kind === 'timer' && current.timerId === id) stopTimerAlert();
    },
    [stopTimerAlert],
  );

  const renameTimer = useCallback((id: string, label: string) => {
    setTimers((prev) => prev.map((item) => (item.id === id ? { ...item, label } : item)));
  }, []);

  const deleteTimer = useCallback((id: string) => {
    const current = ringingRef.current;
    if (current && current.kind === 'timer' && current.timerId === id) {
      ringtone.current?.stop();
      ringtone.current = null;
      setRinging(null);
    }
    setTimers((prev) => prev.filter((timer) => timer.id !== id));
  }, []);

  const addStopwatch = useCallback(() => {
    setStopwatches((prev) => [
      ...prev,
      {
        id: newId('watch'),
        label: `Stopwatch ${prev.length + 1}`,
        status: 'paused',
        elapsed: 0,
        laps: [],
      },
    ]);
  }, []);

  const toggleStopwatch = useCallback((id: string) => {
    const ms = Date.now();
    setStopwatches((prev) =>
      prev.map((watch) => {
        if (watch.id !== id) return watch;
        if (watch.status === 'running') {
          return {
            ...watch,
            status: 'paused',
            elapsed: watch.elapsed + Math.max(0, ms - (watch.startedAt ?? ms)),
            startedAt: undefined,
          };
        }
        return { ...watch, status: 'running', startedAt: ms };
      }),
    );
  }, []);

  const lapStopwatch = useCallback((id: string) => {
    const ms = Date.now();
    setStopwatches((prev) =>
      prev.map((watch) => {
        if (watch.id !== id || watch.status !== 'running') return watch;
        const elapsed = watch.elapsed + Math.max(0, ms - (watch.startedAt ?? ms));
        return { ...watch, laps: [...watch.laps, elapsed] };
      }),
    );
  }, []);

  const resetStopwatch = useCallback((id: string) => {
    setStopwatches((prev) =>
      prev.map((watch) =>
        watch.id === id
          ? { ...watch, status: 'paused', elapsed: 0, startedAt: undefined, laps: [] }
          : watch,
      ),
    );
  }, []);

  const renameStopwatch = useCallback((id: string, label: string) => {
    setStopwatches((prev) => prev.map((item) => (item.id === id ? { ...item, label } : item)));
  }, []);

  const deleteStopwatch = useCallback((id: string) => {
    setStopwatches((prev) => prev.filter((watch) => watch.id !== id));
  }, []);

  const sortedAlarms = useMemo(
    () => [...alarms].sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)),
    [alarms],
  );

  const upcoming = useMemo(() => nextEnabledAlarm(alarms, now), [alarms, now]);

  const runningTimers = useMemo(
    () => timers.filter((timer) => timer.status === 'running' && timer.endsAt !== undefined),
    [timers],
  );

  const nearestTimer = useMemo(() => {
    if (runningTimers.length === 0) return null;
    return runningTimers.reduce((a, b) => ((a.endsAt ?? 0) <= (b.endsAt ?? 0) ? a : b));
  }, [runningTimers]);

  const activeAlarms = alarms.filter((alarm) => alarm.enabled).length;
  const runningWatches = stopwatches.filter((watch) => watch.status === 'running').length;
  const clock = clockParts(now.getHours(), now.getMinutes());

  const viewTitle = view === 'alarms' ? 'Alarms' : view === 'timers' ? 'Timers' : 'Stopwatches';
  const viewSubtitle =
    view === 'alarms'
      ? `${alarms.length} ${alarms.length === 1 ? 'alarm' : 'alarms'} · ${activeAlarms} active`
      : view === 'timers'
        ? `${timers.length} ${timers.length === 1 ? 'timer' : 'timers'} · ${runningTimers.length} running`
        : `${stopwatches.length} ${stopwatches.length === 1 ? 'stopwatch' : 'stopwatches'} · ${runningWatches} running`;

  const alert = ringing;

  return (
    <>
      <div className="app">
        <aside className="panel">
          <div className="brand">
            <span className="brand__mark">
              <BedlamMark size={52} />
            </span>
            <div>
              <h1>Bedlam</h1>
              <p className="tagline">The alarm clock that never wakes you the same way twice.</p>
            </div>
          </div>

          <div className="clock">
            <div className="clock__main">
              {clock.time}
              <span className="clock__sec">:{pad(now.getSeconds())}</span>
              {clock.period && <span className="clock__period">{clock.period}</span>}
            </div>
            <div className="clock__date">{fullDate(now)}</div>
          </div>

          <div className="next">
            <span className="next__label">Next alarm</span>
            <div className="next__time">
              {upcoming ? formatClock(upcoming.alarm.hour, upcoming.alarm.minute) : '—'}
            </div>
            {upcoming ? (
              <div className="next__meta">
                {upcoming.alarm.label || 'Alarm'} ·{' '}
                {upcoming.snoozed ? 'Snoozed' : dayLabel(upcoming.at, now)} · in{' '}
                {countdown(upcoming.at - now.getTime())}
              </div>
            ) : (
              <div className="next__meta">No active alarm. Add one to start.</div>
            )}
          </div>

          {nearestTimer && nearestTimer.endsAt !== undefined && (
            <button type="button" className="panel__timers" onClick={() => setView('timers')}>
              <TimerIcon size={14} />
              {runningTimers.length} {runningTimers.length === 1 ? 'timer' : 'timers'} running
              <span className="panel__timers-time">
                {formatTimer(nearestTimer.endsAt - now.getTime())}
              </span>
            </button>
          )}

          <div className="panel__foot">
            <label className="volume">
              <VolumeIcon size={15} />
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label="Alarm volume"
              />
              <span className="volume__value">{Math.round(volume * 100)}%</span>
            </label>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setSettingsOpen(true)}
            >
              <SettingsIcon size={14} /> Settings
            </button>
            {audioReady ? (
              <span className="status">
                <span className="status__dot" /> Sound ready
              </span>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  unlockAudio();
                  setAudioReady(true);
                }}
              >
                Enable sound
              </button>
            )}
          </div>
        </aside>

        <main className="main">
          <nav className="tabs" role="tablist" aria-label="Clock mode">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'alarms'}
              className={`tab ${view === 'alarms' ? 'on' : ''}`}
              onClick={() => setView('alarms')}
            >
              <BellIcon size={14} /> Alarms
              {activeAlarms > 0 && <span className="tab__badge">{activeAlarms}</span>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'timers'}
              className={`tab ${view === 'timers' ? 'on' : ''}`}
              onClick={() => setView('timers')}
            >
              <TimerIcon size={14} /> Timers
              {runningTimers.length > 0 && <span className="tab__badge">{runningTimers.length}</span>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'stopwatch'}
              className={`tab ${view === 'stopwatch' ? 'on' : ''}`}
              onClick={() => setView('stopwatch')}
            >
              <StopwatchIcon size={14} /> Stopwatch
              {runningWatches > 0 && <span className="tab__badge">{runningWatches}</span>}
            </button>
          </nav>

          <div className="main__head">
            <div>
              <h2 className="main__title">{viewTitle}</h2>
              <p className="hint">{viewSubtitle}</p>
            </div>
            {view === 'alarms' && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setEditor({ alarm: null })}
              >
                <PlusIcon size={16} /> New alarm
              </button>
            )}
            {view === 'timers' && (
              <button type="button" className="btn btn--primary" onClick={() => setTimerEditor(true)}>
                <PlusIcon size={16} /> New timer
              </button>
            )}
            {view === 'stopwatch' && (
              <button type="button" className="btn btn--primary" onClick={addStopwatch}>
                <PlusIcon size={16} /> Add stopwatch
              </button>
            )}
          </div>

          {view === 'alarms' && activeAlarms > 0 && (
            <p className="note">
              Keep this window open. An alarm rings only while the page is open.
            </p>
          )}

          {view === 'alarms' &&
            (sortedAlarms.length === 0 ? (
              <div className="empty">
                <span className="empty__icon">
                  <BellIcon size={22} />
                </span>
                <h3>No alarms yet</h3>
                <p>
                  Add an alarm, pick a set of sounds, then choose Single, Shuffle or Cycle. Every
                  ring is a surprise.
                </p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setEditor({ alarm: null })}
                >
                  <PlusIcon size={16} /> Create your first alarm
                </button>
              </div>
            ) : (
              <div className="alarm-list">
                {sortedAlarms.map((alarm) => (
                  <AlarmCard
                    key={alarm.id}
                    alarm={alarm}
                    now={now}
                    preview={preview?.alarmId === alarm.id ? preview.soundId : null}
                    onToggle={toggleAlarm}
                    onEdit={(target) => setEditor({ alarm: target })}
                    onDuplicate={duplicateAlarm}
                    onDelete={deleteAlarm}
                    onPreview={handlePreview}
                  />
                ))}
              </div>
            ))}

          {view === 'timers' &&
            (timers.length === 0 ? (
              <div className="empty">
                <span className="empty__icon">
                  <TimerIcon size={22} />
                </span>
                <h3>No timers yet</h3>
                <p>Start as many timers as you need. Each one runs on its own and rings when it ends.</p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setTimerEditor(true)}
                >
                  <PlusIcon size={16} /> Start a timer
                </button>
              </div>
            ) : (
              <div className="timer-list">
                {timers.map((timer) => (
                  <TimerCard
                    key={timer.id}
                    timer={timer}
                    now={now}
                    onToggle={toggleTimer}
                    onReset={resetTimer}
                    onAddMinute={addMinute}
                    onRestart={restartTimer}
                    onRename={renameTimer}
                    onDelete={deleteTimer}
                  />
                ))}
              </div>
            ))}

          {view === 'stopwatch' &&
            (stopwatches.length === 0 ? (
              <div className="empty">
                <span className="empty__icon">
                  <StopwatchIcon size={22} />
                </span>
                <h3>No stopwatch running</h3>
                <p>Add one stopwatch, or several. Take laps on each and reset them when you need.</p>
                <button type="button" className="btn btn--primary" onClick={addStopwatch}>
                  <PlusIcon size={16} /> Add stopwatch
                </button>
              </div>
            ) : (
              <div className="stopwatch-list">
                {stopwatches.map((stopwatch) => (
                  <StopwatchCard
                    key={stopwatch.id}
                    stopwatch={stopwatch}
                    onToggle={toggleStopwatch}
                    onLap={lapStopwatch}
                    onReset={resetStopwatch}
                    onRename={renameStopwatch}
                    onDelete={deleteStopwatch}
                  />
                ))}
              </div>
            ))}

          <footer className="about">
            <h3 className="about__title">Why it fights alarm fatigue</h3>
            <p className="hint">Your ear learns to ignore a sound it hears every morning.</p>
            <ul className="about__list">
              <li>40 sounds and three ways to use them.</li>
              <li>Single keeps one sound.</li>
              <li>Shuffle picks a new sound at each ring.</li>
              <li>Cycle treats the selected alarms as a playlist.</li>
              <li>Sounds can be cycled and shuffled even during the same alarm.</li>
            </ul>
            <p className="hint">
              Bedlam is also available as a KDE Desktop widget!{' '}
              <a className="link" href={RELEASES_URL}>
                Download
              </a>{' '}
              from my Github.
            </p>
            <p className="hint">
              Made by{' '}
              <a className="link" href={AUTHOR_URL}>
                AceMcCrank
              </a>
              . If Bedlam helps you wake up,{' '}
              <a className="link" href={KOFI_URL}>
                buy me a coffee on Ko-fi
              </a>
              .{' '}
              <a className="link" href="/sounds/CREDITS.md">
                Sound credits
              </a>
              .
            </p>
          </footer>
        </main>
      </div>

      {editor && (
        <AlarmEditor
          initial={editor.alarm}
          volume={volume}
          onSave={saveAlarm}
          onClose={() => setEditor(null)}
        />
      )}

      {timerEditor && (
        <TimerEditor volume={volume} onSave={addTimer} onClose={() => setTimerEditor(false)} />
      )}

      {settingsOpen && (
        <SettingsSheet
          snoozeMinutes={snoozeMinutes}
          volume={volume}
          theme={theme}
          onSnoozeChange={setSnoozeMinutes}
          onVolumeChange={setVolume}
          onThemeChange={setTheme}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {alert?.kind === 'alarm' && (
        <RingingScreen
          ring={alert}
          now={now}
          soundName={SOUNDS[alert.soundId].name}
          snoozeMinutes={snoozeMinutes}
          soundBlocked={soundBlocked || !audioReady}
          onPlaySound={playAlertSound}
          onSnooze={snooze}
          onDismiss={dismiss}
        />
      )}

      {alert?.kind === 'timer' && (
        <TimerDoneScreen
          label={alert.label}
          soundName={SOUNDS[alert.soundId].name}
          onRestart={() => restartTimer(alert.timerId)}
          onStop={stopTimerAlert}
        />
      )}
    </>
  );
}
