import {
  BellIcon,
  CopyIcon,
  LoopIcon,
  PencilIcon,
  PlayIcon,
  ShuffleIcon,
  StopIcon,
} from '../icons';
import { DeleteButton } from './DeleteButton';
import { SOUNDS, type SoundId } from '../sounds';
import { countdown, formatClock, nextAt, repeatLabel } from '../time';
import type { Alarm } from '../types';

interface Props {
  alarm: Alarm;
  now: Date;
  preview: SoundId | null;
  onToggle: (id: string) => void;
  onEdit: (alarm: Alarm) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onPreview: (alarm: Alarm) => void;
}

export function AlarmCard({
  alarm,
  now,
  preview,
  onToggle,
  onEdit,
  onDelete,
  onDuplicate,
  onPreview,
}: Props) {
  const snoozed = typeof alarm.snoozeUntil === 'number' && alarm.snoozeUntil > now.getTime();
  const at = snoozed && alarm.snoozeUntil !== undefined ? alarm.snoozeUntil : nextAt(alarm, now);
  const timing = !alarm.enabled
    ? 'Paused'
    : at !== null
      ? `in ${countdown(at - now.getTime())}`
      : 'Waiting';

  const modeLabel = alarm.mode === 'single' ? 'Single' : alarm.mode === 'cycle' ? 'Cycle' : 'Shuffle';

  return (
    <article className={`alarm ${alarm.enabled ? 'is-on' : 'is-off'}`}>
      <div className="alarm__head">
        <div>
          <div className="alarm__time">{formatClock(alarm.hour, alarm.minute)}</div>
          <div className="alarm__sub">
            <span className="alarm__label">{alarm.label || 'Alarm'}</span>
            <span className="dot" aria-hidden />
            <span>{repeatLabel(alarm)}</span>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={alarm.enabled}
          aria-label={`${alarm.enabled ? 'Disable' : 'Enable'} alarm ${alarm.label || formatClock(alarm.hour, alarm.minute)}`}
          className={`switch ${alarm.enabled ? 'on' : ''}`}
          onClick={() => onToggle(alarm.id)}
        >
          <span />
        </button>
      </div>

      <div className="alarm__meta">
        <span className="chip chip--mode">
          {alarm.mode === 'single' ? (
            <BellIcon size={13} />
          ) : alarm.mode === 'cycle' ? (
            <LoopIcon size={13} />
          ) : (
            <ShuffleIcon size={13} />
          )}
          {modeLabel}
        </span>
        <span className="chip">
          {alarm.mode === 'single'
            ? SOUNDS[alarm.pool[0] ?? 'beep'].name
            : `${alarm.pool.length} ${alarm.pool.length === 1 ? 'sound' : 'sounds'}`}
        </span>
        <span className={`alarm__next ${snoozed ? 'is-snoozed' : ''}`}>
          {snoozed ? 'Snoozed' : 'Next'} {timing}
        </span>
      </div>

      <div className="alarm__actions">
        <button
          type="button"
          className={`btn btn--sm btn--preview ${preview ? 'is-playing' : ''}`}
          onClick={() => onPreview(alarm)}
          aria-label={preview ? 'Stop preview' : 'Preview a sound'}
        >
          {preview ? <StopIcon size={13} /> : <PlayIcon size={13} />}
          <span className="alarm__preview-label">
            {preview ? SOUNDS[preview].name : 'Preview'}
          </span>
        </button>
        <div className="alarm__tools">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onDuplicate(alarm.id)}
            aria-label="Duplicate alarm"
            title="Duplicate alarm"
          >
            <CopyIcon size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(alarm)}
            aria-label="Edit alarm"
            title="Edit alarm"
          >
            <PencilIcon size={16} />
          </button>
          <DeleteButton label="alarm" onConfirm={() => onDelete(alarm.id)} />
        </div>
      </div>
    </article>
  );
}
