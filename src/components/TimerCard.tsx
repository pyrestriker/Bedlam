import { useEffect, useState } from 'react';
import { PauseIcon, PencilIcon, PlayIcon, PlusIcon, ResetIcon } from '../icons';
import { DeleteButton } from './DeleteButton';
import { SOUNDS } from '../sounds';
import { formatTimer } from '../time';
import type { TimerItem } from '../types';

interface Props {
  timer: TimerItem;
  now: Date;
  onToggle: (id: string) => void;
  onReset: (id: string) => void;
  onAddMinute: (id: string) => void;
  onRestart: (id: string) => void;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
}

export function TimerCard({
  timer,
  now,
  onToggle,
  onReset,
  onAddMinute,
  onRestart,
  onRename,
  onDelete,
}: Props) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(timer.label);

  useEffect(() => {
    setName(timer.label);
  }, [timer.label]);

  const running = timer.status === 'running' && timer.endsAt !== undefined;
  const remaining = running
    ? Math.max(0, Math.min(timer.duration, (timer.endsAt as number) - now.getTime()))
    : timer.remaining;
  const progress = timer.duration > 0 ? Math.min(1, remaining / timer.duration) : 0;
  const done = timer.status === 'done';

  const commitRename = () => {
    onRename(timer.id, name.trim());
    setRenaming(false);
  };

  return (
    <article className={`timer ${done ? 'is-done' : ''}`}>
      <div>
        <div className="timer__head">
          <div>
            {renaming ? (
              <input
                className="text-input text-input--inline"
                type="text"
                value={name}
                maxLength={48}
                autoFocus
                aria-label="Timer name"
                onChange={(event) => setName(event.target.value)}
                onBlur={commitRename}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitRename();
                  if (event.key === 'Escape') {
                    setName(timer.label);
                    setRenaming(false);
                  }
                }}
              />
            ) : (
              <div className="timer__label">
                {timer.label || 'Timer'}
                <button
                  type="button"
                  className="icon-btn icon-btn--tiny"
                  onClick={() => setRenaming(true)}
                  aria-label="Rename timer"
                  title="Rename timer"
                >
                  <PencilIcon size={13} />
                </button>
              </div>
            )}
            <div className="timer__sound">{SOUNDS[timer.soundId].name}</div>
          </div>
          <span className={`chip ${done ? 'chip--done' : running ? 'chip--live' : ''}`}>
            {done ? 'Done' : running ? 'Running' : 'Paused'}
          </span>
        </div>
        <div className={`timer__time ${done ? 'is-done' : ''}`}>{formatTimer(remaining)}</div>
        <div className="timer__bar">
          <span style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="timer__actions">
        {done ? (
          <button type="button" className="btn btn--sm btn--primary" onClick={() => onRestart(timer.id)}>
            <ResetIcon size={13} /> Start again
          </button>
        ) : (
          <>
            <button type="button" className="btn btn--sm btn--primary" onClick={() => onToggle(timer.id)}>
              {running ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button type="button" className="btn btn--sm" onClick={() => onAddMinute(timer.id)}>
              <PlusIcon size={12} /> 1 min
            </button>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => onReset(timer.id)}
              aria-label="Reset timer"
              title="Reset timer"
            >
              <ResetIcon size={13} />
            </button>
          </>
        )}
        <span className="timer__spacer" />
        <DeleteButton label="timer" onConfirm={() => onDelete(timer.id)} />
      </div>
    </article>
  );
}
