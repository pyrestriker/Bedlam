import { useState } from 'react';
import { ShuffleIcon } from '../icons';
import { clockParts } from '../time';
import type { SoundId } from '../sounds';
import { enableNotifications } from '../util';

interface Props {
  ring: { alarmId: string; label: string; soundId: SoundId };
  now: Date;
  soundName: string;
  snoozeMinutes: number;
  soundBlocked: boolean;
  onPlaySound: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

function readPermission(): Permission {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export function RingingScreen({
  ring,
  now,
  soundName,
  snoozeMinutes,
  soundBlocked,
  onPlaySound,
  onSnooze,
  onDismiss,
}: Props) {
  const clock = clockParts(now.getHours(), now.getMinutes());
  const [permission, setPermission] = useState<Permission>(readPermission);

  const allowNotifications = () => {
    enableNotifications();
    window.setTimeout(() => setPermission(readPermission()), 600);
  };

  return (
    <div className="ring" role="dialog" aria-modal="true" aria-label="Alarm ringing">
      <div className="ring__card">
        <div className="ring__pulse" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <p className="ring__eyebrow">Alarm ringing</p>
        <h2 className="ring__label">{ring.label || 'Alarm'}</h2>
        <div className="ring__time">
          {clock.time}
          {clock.period && <span className="ring__period">{clock.period}</span>}
        </div>
        <p className="ring__sound">
          <span className="eq" aria-hidden>
            <i style={{ animationDelay: '0s' }} />
            <i style={{ animationDelay: '.15s' }} />
            <i style={{ animationDelay: '.3s' }} />
            <i style={{ animationDelay: '.45s' }} />
          </span>
          <ShuffleIcon size={14} />
          {soundName}
        </p>
        {soundBlocked && (
          <div className="ring__blocked">
            <p className="hint">The browser blocked the sound until you tap.</p>
            <button type="button" className="btn" onClick={onPlaySound}>
              Play sound
            </button>
          </div>
        )}
        {permission !== 'granted' && (
          <div className="ring__blocked">
            <p className="hint">
              {permission === 'denied'
                ? 'This browser blocks notifications. Allow them in the browser settings to get a system alert.'
                : permission === 'unsupported'
                  ? 'This browser cannot show notifications.'
                  : 'Notifications are off, so no system alert will show.'}
            </p>
            {permission === 'default' && (
              <button type="button" className="btn" onClick={allowNotifications}>
                Allow notifications
              </button>
            )}
          </div>
        )}
        <div className="ring__actions">
          <button type="button" className="btn btn--ghost btn--lg" onClick={onSnooze}>
            Snooze {snoozeMinutes} min
          </button>
          <button type="button" className="btn btn--primary btn--lg" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
