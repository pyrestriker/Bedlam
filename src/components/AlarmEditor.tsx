import { useEffect, useRef, useState } from 'react';
import { CheckIcon, LoopIcon, PlayIcon, ShuffleIcon, StopIcon, XIcon } from '../icons';
import {
  ALL_SOUND_IDS,
  playPreview,
  SOUND_GROUPS,
  SOUND_LIST,
  stopPreview,
  type RingMode,
  type SoundId,
} from '../sounds';
import { formatClock, nextOnceDate, pad } from '../time';
import type { Alarm, MonthWeek, RepeatMode, SoundMode, YearDate } from '../types';
import { newId } from '../util';

interface Props {
  initial: Alarm | null;
  volume: number;
  onSave: (alarm: Alarm) => void;
  onClose: () => void;
}

const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const PRESETS: Array<{ label: string; days: number[] }> = [
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: 'Weekdays', days: [1, 2, 3, 4, 5] },
  { label: 'Weekends', days: [0, 6] },
  { label: 'Once', days: [] },
];
const REPEAT_MODES: Array<{ value: RepeatMode; label: string }> = [
  { value: 'weekly', label: 'Week' },
  { value: 'monthDays', label: 'Month days' },
  { value: 'monthWeek', label: 'Nth weekday' },
  { value: 'yearly', label: 'Date' },
];
const RING_MODES: Array<{ id: RingMode; label: string }> = [
  { id: 'same', label: 'Same sound' },
  { id: 'cycle', label: 'Cycle' },
  { id: 'shuffle', label: 'Shuffle' },
];
const WEEK_LABELS = ['1st', '2nd', '3rd', '4th', 'Last'];
const MONTH_LABELS = [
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

/** Reads text like "1, 15, 31" into sorted, unique days of the month. */
function parseMonthDays(text: string): number[] {
  const days = new Set<number>();
  for (const part of text.split(/[,\s]+/)) {
    const value = Number(part);
    if (Number.isInteger(value) && value >= 1 && value <= 31) days.add(value);
  }
  return [...days].sort((a, b) => a - b);
}

function createDraft(): Alarm {
  const soon = new Date(Date.now() + 60 * 60 * 1000);
  return {
    id: newId('alarm'),
    label: '',
    hour: soon.getHours(),
    minute: 0,
    days: [0, 1, 2, 3, 4, 5, 6],
    repeat: 'weekly',
    monthDays: [1],
    monthWeek: { week: 1, day: 1 },
    yearDate: { month: 0, day: 1 },
    mode: 'shuffle',
    pool: [...ALL_SOUND_IDS],
    enabled: true,
    cursor: 0,
  };
}

export function AlarmEditor({ initial, volume, onSave, onClose }: Props) {
  const [draft] = useState<Alarm>(() => initial ?? createDraft());
  const [time, setTime] = useState(() => `${pad(draft.hour)}:${pad(draft.minute)}`);
  const [label, setLabel] = useState(draft.label);
  const [days, setDays] = useState<number[]>(draft.days);
  const [repeat, setRepeat] = useState<RepeatMode>(draft.repeat);
  const [monthDaysText, setMonthDaysText] = useState(draft.monthDays.join(', '));
  const [monthWeek, setMonthWeek] = useState<MonthWeek>(draft.monthWeek);
  const [yearDate, setYearDate] = useState<YearDate>(draft.yearDate);
  const [mode, setMode] = useState<SoundMode>(draft.mode);
  const [ringMode, setRingMode] = useState<RingMode>(draft.ringMode ?? 'same');
  const [pool, setPool] = useState<SoundId[]>(draft.pool);
  const [singleSound, setSingleSound] = useState<SoundId>(draft.pool[0] ?? 'beep');
  const [previewing, setPreviewing] = useState<SoundId | null>(null);
  const previewTimer = useRef<number | null>(null);

  const clearPreviewTimer = () => {
    if (previewTimer.current !== null) {
      window.clearTimeout(previewTimer.current);
      previewTimer.current = null;
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      clearPreviewTimer();
      stopPreview();
    };
  }, []);

  const toggleDay = (day: number) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day].sort(),
    );
  };

  const toggleSound = (id: SoundId) => {
    setPool((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      return ALL_SOUND_IDS.filter((soundId) => next.includes(soundId));
    });
  };

  const previewSound = (id: SoundId) => {
    clearPreviewTimer();
    if (previewing === id) {
      stopPreview();
      setPreviewing(null);
      return;
    }
    playPreview(id, volume);
    setPreviewing(id);
    previewTimer.current = window.setTimeout(() => {
      setPreviewing(null);
      previewTimer.current = null;
    }, 2400);
  };

  const timeValid = /^\d{2}:\d{2}$/.test(time);
  const canSave = timeValid && (mode === 'single' || pool.length > 0);

  const save = () => {
    if (!canSave) return;
    const [hour, minute] = time.split(':').map(Number);
    const once = repeat === 'weekly' && days.length === 0;
    onSave({
      ...draft,
      label: label.trim(),
      hour,
      minute,
      days: [...days].sort((a, b) => a - b),
      onceDate: once ? nextOnceDate(hour, minute) : undefined,
      repeat,
      monthDays: parseMonthDays(monthDaysText),
      monthWeek,
      yearDate: { month: yearDate.month, day: Math.min(31, Math.max(1, yearDate.day || 1)) },
      mode,
      pool: mode === 'single' ? [singleSound] : pool,
      ringMode,
      enabled: initial ? initial.enabled : true,
    });
  };

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div className="sheet">
        <div className="sheet__head">
          <div>
            <span className="sheet__eyebrow">{initial ? 'Edit alarm' : 'New alarm'}</span>
            <h2 className="sheet__title" id="sheet-title">
              {label.trim() || formatTimeLabel(time)}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={18} />
          </button>
        </div>

        <div className="sheet__body">
          <div className="field">
            <label className="field__label" htmlFor="alarm-time">
              Time
            </label>
            <input
              id="alarm-time"
              className="time-input"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="alarm-label">
              Label
            </label>
            <input
              id="alarm-label"
              className="text-input"
              type="text"
              value={label}
              maxLength={48}
              placeholder="Wake up, Gym, Take pills…"
              onChange={(event) => setLabel(event.target.value)}
            />
          </div>

          <div className="field">
            <span className="field__label">Repeat</span>
            <div className="quick">
              {REPEAT_MODES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`quick__btn ${repeat === item.value ? 'on' : ''}`}
                  onClick={() => setRepeat(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {repeat === 'weekly' && (
              <>
                <div className="days">
                  {DAY_LABELS.map((day, index) => (
                    <button
                      key={day}
                      type="button"
                      className={`day ${days.includes(index) ? 'on' : ''}`}
                      aria-pressed={days.includes(index)}
                      onClick={() => toggleDay(index)}
                    >
                      {day}
                    </button>
                  ))}
                </div>
                <div className="quick">
                  {PRESETS.map((preset) => {
                    const active = preset.days.join() === [...days].sort().join();
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        className={`quick__btn ${active ? 'on' : ''}`}
                        onClick={() => setDays([...preset.days])}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {repeat === 'monthDays' && (
              <>
                <input
                  className="text-input"
                  type="text"
                  value={monthDaysText}
                  placeholder="1, 15, 31"
                  aria-label="Days of the month"
                  onChange={(event) => setMonthDaysText(event.target.value)}
                />
                <p className="hint">
                  Type the days with commas. Day 31 is skipped in short months.
                </p>
              </>
            )}

            {repeat === 'monthWeek' && (
              <>
                <div className="days">
                  {WEEK_LABELS.map((labelText, index) => {
                    const week = index + 1;
                    return (
                      <button
                        key={labelText}
                        type="button"
                        className={`day ${monthWeek.week === week ? 'on' : ''}`}
                        aria-pressed={monthWeek.week === week}
                        onClick={() => setMonthWeek({ ...monthWeek, week })}
                      >
                        {labelText}
                      </button>
                    );
                  })}
                </div>
                <div className="days">
                  {DAY_LABELS.map((day, index) => (
                    <button
                      key={day}
                      type="button"
                      className={`day ${monthWeek.day === index ? 'on' : ''}`}
                      aria-pressed={monthWeek.day === index}
                      onClick={() => setMonthWeek({ ...monthWeek, day: index })}
                    >
                      {day}
                    </button>
                  ))}
                </div>
                <p className="hint">
                  For example, 2nd Tuesday, or Last Friday.
                </p>
              </>
            )}

            {repeat === 'yearly' && (
              <div className="sound-row">
                <select
                  className="select"
                  value={yearDate.month}
                  aria-label="Month"
                  onChange={(event) =>
                    setYearDate({ ...yearDate, month: Number(event.target.value) })
                  }
                >
                  {MONTH_LABELS.map((name, index) => (
                    <option key={name} value={index}>
                      {name}
                    </option>
                  ))}
                </select>
                <input
                  className="number-input"
                  type="number"
                  min={1}
                  max={31}
                  value={yearDate.day}
                  aria-label="Day of the month"
                  onChange={(event) =>
                    setYearDate({ ...yearDate, day: Number(event.target.value) })
                  }
                />
              </div>
            )}
          </div>

          <div className="field">
            <span className="field__label">Sound mode</span>
            <div className="modes" role="radiogroup" aria-label="Sound mode">
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'single'}
                className={`mode ${mode === 'single' ? 'on' : ''}`}
                onClick={() => setMode('single')}
              >
                <span className="mode__name">Single</span>
                <span className="mode__desc">One sound, the same every time.</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'shuffle'}
                className={`mode ${mode === 'shuffle' ? 'on' : ''}`}
                onClick={() => setMode('shuffle')}
              >
                <span className="mode__name">
                  <ShuffleIcon size={15} /> Shuffle
                </span>
                <span className="mode__desc">A random sound each time. Never twice in a row.</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'cycle'}
                className={`mode ${mode === 'cycle' ? 'on' : ''}`}
                onClick={() => setMode('cycle')}
              >
                <span className="mode__name">
                  <LoopIcon size={15} /> Cycle
                </span>
                <span className="mode__desc">Go through the list in order, then start again.</span>
              </button>
            </div>
          </div>

          {mode !== 'single' && (
            <div className="field">
              <span className="field__label">During a ring</span>
              <div className="quick" role="radiogroup" aria-label="During a ring">
                {RING_MODES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={ringMode === option.id}
                    className={`quick__btn ${ringMode === option.id ? 'on' : ''}`}
                    onClick={() => setRingMode(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="hint">
                Same sound repeats it. Cycle and Shuffle change the sound each time it repeats
                while the alarm rings.
              </p>
            </div>
          )}

          {mode === 'single' ? (
            <div className="field">
              <label className="field__label" htmlFor="single-sound">
                Sound
              </label>
              <div className="sound-row">
                <select
                  id="single-sound"
                  className="select"
                  value={singleSound}
                  onChange={(event) => setSingleSound(event.target.value as SoundId)}
                >
                  {SOUND_GROUPS.map((group) => (
                    <optgroup key={group.id} label={group.label}>
                      {group.sounds.map((sound) => (
                        <option key={sound.id} value={sound.id}>
                          {sound.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn"
                  onClick={() => previewSound(singleSound)}
                  aria-label={previewing === singleSound ? 'Stop sound preview' : 'Preview sound'}
                >
                  {previewing === singleSound ? <StopIcon size={13} /> : <PlayIcon size={13} />}
                  {previewing === singleSound ? 'Stop' : 'Preview'}
                </button>
              </div>
            </div>
          ) : (
            <div className="field">
              <div className="pool__head">
                <span className="field__label">
                  Sounds <span className="pool__count">{pool.length}/{SOUND_LIST.length}</span>
                </span>
                <div className="pool__bulk">
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setPool([...ALL_SOUND_IDS])}
                  >
                    All
                  </button>
                  <button type="button" className="link-btn" onClick={() => setPool([])}>
                    None
                  </button>
                </div>
              </div>
              {SOUND_GROUPS.map((group) => (
                <div key={group.id} className="pool__group">
                  <span className="pool__group-title">{group.label}</span>
                  <div className="pool__grid">
                    {group.sounds.map((sound) => {
                      const selected = pool.includes(sound.id);
                      return (
                        <div key={sound.id} className={`sound ${selected ? 'on' : ''}`}>
                          <button
                            type="button"
                            className="sound__pick"
                            aria-pressed={selected}
                            onClick={() => toggleSound(sound.id)}
                          >
                            <span className="sound__check">
                              {selected && <CheckIcon size={11} />}
                            </span>
                            <span className="sound__body">
                              <span className="sound__name">{sound.name}</span>
                              <span className="sound__hint">{sound.hint}</span>
                            </span>
                          </button>
                          <button
                            type="button"
                            className="sound__play"
                            aria-label={`Preview ${sound.name}`}
                            title={`Preview ${sound.name}`}
                            onClick={() => previewSound(sound.id)}
                          >
                            {previewing === sound.id ? (
                              <StopIcon size={12} />
                            ) : (
                              <PlayIcon size={12} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {pool.length === 0 && (
                <p className="warn">Pick at least one sound so the alarm can ring.</p>
              )}
            </div>
          )}
        </div>

        <div className="sheet__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={!canSave}>
            {initial ? 'Save changes' : 'Save alarm'}
          </button>
        </div>
      </div>
    </div>
  );
}

function formatTimeLabel(value: string): string {
  if (!/^\d{2}:\d{2}$/.test(value)) return 'Alarm';
  const [hour, minute] = value.split(':').map(Number);
  return formatClock(hour, minute);
}
