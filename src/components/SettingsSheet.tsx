import { useEffect, useState } from 'react';
import { XIcon } from '../icons';
import { playPreview, SOUNDS, stopPreview } from '../sounds';
import type { ThemeChoice } from '../types';
import { enableNotifications } from '../util';

interface Props {
  snoozeMinutes: number;
  volume: number;
  theme: ThemeChoice;
  onSnoozeChange: (minutes: number) => void;
  onVolumeChange: (volume: number) => void;
  onThemeChange: (theme: ThemeChoice) => void;
  onClose: () => void;
}

const THEMES: Array<{ value: ThemeChoice; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

function permissionLabel(): string {
  if (typeof Notification === 'undefined') return 'This browser cannot show notifications.';
  if (Notification.permission === 'granted') return 'Notifications are on.';
  if (Notification.permission === 'denied') return 'Notifications are blocked in the browser settings.';
  return 'Notifications are off.';
}

export function SettingsSheet({
  snoozeMinutes,
  volume,
  theme,
  onSnoozeChange,
  onVolumeChange,
  onThemeChange,
  onClose,
}: Props) {
  const [permission, setPermission] = useState(permissionLabel);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    return () => stopPreview();
  }, []);

  const testSound = () => {
    if (testing) {
      stopPreview();
      setTesting(false);
      return;
    }
    playPreview('chime', volume);
    setTesting(true);
    window.setTimeout(() => setTesting(false), 2400);
  };

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="sheet">
        <div className="sheet__head">
          <div>
            <span className="sheet__eyebrow">Settings</span>
            <h2 className="sheet__title" id="settings-title">
              Bedlam
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <XIcon size={18} />
          </button>
        </div>

        <div className="sheet__body">
          <div className="field">
            <span className="field__label">Theme</span>
            <div className="quick">
              {THEMES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`quick__btn ${theme === item.value ? 'on' : ''}`}
                  aria-pressed={theme === item.value}
                  onClick={() => onThemeChange(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="hint">System follows your computer's light or dark setting.</p>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="snooze-minutes">
              Snooze length
            </label>
            <div className="sound-row">
              <input
                id="snooze-minutes"
                className="number-input"
                type="number"
                min={1}
                max={60}
                value={snoozeMinutes}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value)) onSnoozeChange(Math.min(60, Math.max(1, value)));
                }}
              />
              <span className="hint">minutes</span>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="settings-volume">
              Volume
            </label>
            <div className="sound-row">
              <input
                id="settings-volume"
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={volume}
                onChange={(event) => onVolumeChange(Number(event.target.value))}
                aria-label="Alarm volume"
              />
              <span className="volume__value">{Math.round(volume * 100)}%</span>
            </div>
          </div>

          <div className="field">
            <span className="field__label">Sound check</span>
            <div className="sound-row">
              <button type="button" className="btn" onClick={testSound}>
                {testing ? 'Stop' : 'Play the chime'}
              </button>
              <span className="hint">{SOUNDS.chime.name}</span>
            </div>
          </div>

          <div className="field">
            <span className="field__label">Notifications</span>
            <p className="hint">{permission}</p>
            {permission !== 'Notifications are on.' && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  enableNotifications();
                  window.setTimeout(() => setPermission(permissionLabel()), 800);
                }}
              >
                Allow notifications
              </button>
            )}
          </div>

        </div>

        <div className="sheet__foot">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
