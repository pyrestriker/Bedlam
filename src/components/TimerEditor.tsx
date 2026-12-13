import { useEffect, useRef, useState } from 'react';
import { PlayIcon, StopIcon, TimerIcon, XIcon } from '../icons';
import { playPreview, SOUND_GROUPS, stopPreview, type SoundId } from '../sounds';
import { formatTimer } from '../time';

export interface TimerDraft {
  label: string;
  duration: number;
  soundId: SoundId;
}

interface Props {
  volume: number;
  onSave: (draft: TimerDraft) => void;
  onClose: () => void;
}

const PRESETS = [60, 180, 300, 600, 900, 1800, 3600];

export function TimerEditor({ volume, onSave, onClose }: Props) {
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('5');
  const [seconds, setSeconds] = useState('0');
  const [label, setLabel] = useState('');
  const [soundId, setSoundId] = useState<SoundId>('chime');
  const [previewing, setPreviewing] = useState(false);
  const previewTimer = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (previewTimer.current !== null) window.clearTimeout(previewTimer.current);
      stopPreview();
    };
  }, []);

  const total =
    (Number(hours) || 0) * 3_600_000 +
    (Number(minutes) || 0) * 60_000 +
    (Number(seconds) || 0) * 1000;

  const applyPreset = (preset: number) => {
    setHours(String(Math.floor(preset / 3600)));
    setMinutes(String(Math.floor((preset % 3600) / 60)));
    setSeconds(String(preset % 60));
  };

  const previewSound = () => {
    if (previewing) {
      stopPreview();
      setPreviewing(false);
      if (previewTimer.current !== null) window.clearTimeout(previewTimer.current);
      return;
    }
    playPreview(soundId, volume);
    setPreviewing(true);
    previewTimer.current = window.setTimeout(() => {
      setPreviewing(false);
      previewTimer.current = null;
    }, 2400);
  };

  const save = () => {
    if (total <= 0) return;
    onSave({ label: label.trim(), duration: total, soundId });
  };

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="timer-sheet-title">
      <div className="sheet">
        <div className="sheet__head">
          <div>
            <span className="sheet__eyebrow">New timer</span>
            <h2 className="sheet__title" id="timer-sheet-title">
              {total > 0 ? formatTimer(total) : 'Set a time'}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={18} />
          </button>
        </div>

        <div className="sheet__body">
          <div className="field">
            <span className="field__label">Length</span>
            <div className="duration">
              <label className="duration__field">
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                  aria-label="Hours"
                />
                <span>hours</span>
              </label>
              <label className="duration__field">
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={minutes}
                  onChange={(event) => setMinutes(event.target.value)}
                  aria-label="Minutes"
                />
                <span>min</span>
              </label>
              <label className="duration__field">
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={seconds}
                  onChange={(event) => setSeconds(event.target.value)}
                  aria-label="Seconds"
                />
                <span>sec</span>
              </label>
            </div>
            <div className="quick">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="quick__btn"
                  onClick={() => applyPreset(preset)}
                >
                  {preset >= 3600 ? `${preset / 3600} hr` : `${preset / 60} min`}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="timer-label">
              Label
            </label>
            <input
              id="timer-label"
              className="text-input"
              type="text"
              value={label}
              maxLength={48}
              placeholder="Tea, Pasta, Workout…"
              onChange={(event) => setLabel(event.target.value)}
            />
          </div>

          <div className="field">
            <span className="field__label">Sound</span>
            <div className="sound-row">
              <select
                className="select"
                value={soundId}
                onChange={(event) => setSoundId(event.target.value as SoundId)}
                aria-label="Timer sound"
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
                onClick={previewSound}
                aria-label={previewing ? 'Stop sound preview' : 'Preview sound'}
              >
                {previewing ? <StopIcon size={13} /> : <PlayIcon size={13} />}
                {previewing ? 'Stop' : 'Preview'}
              </button>
            </div>
          </div>

          <p className="hint hint--icon">
            <TimerIcon size={14} /> The timer starts right away. You can run many at once.
          </p>
        </div>

        <div className="sheet__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={total <= 0}>
            Start timer
          </button>
        </div>
      </div>
    </div>
  );
}
