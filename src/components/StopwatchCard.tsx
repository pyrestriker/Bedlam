import { useEffect, useState } from 'react';
import { FlagIcon, PauseIcon, PencilIcon, PlayIcon, ResetIcon } from '../icons';
import { DeleteButton } from './DeleteButton';
import { formatStopwatch, stopwatchElapsed } from '../time';
import type { StopwatchItem } from '../types';

interface Props {
  stopwatch: StopwatchItem;
  onToggle: (id: string) => void;
  onLap: (id: string) => void;
  onReset: (id: string) => void;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
}

export function StopwatchCard({ stopwatch, onToggle, onLap, onReset, onRename, onDelete }: Props) {
  const [, forceRender] = useState(0);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(stopwatch.label);

  useEffect(() => {
    if (stopwatch.status !== 'running') return;
    const interval = window.setInterval(() => forceRender((value) => value + 1), 60);
    return () => window.clearInterval(interval);
  }, [stopwatch.status]);

  useEffect(() => {
    setName(stopwatch.label);
  }, [stopwatch.label]);

  const elapsed = stopwatchElapsed(stopwatch, Date.now());
  const running = stopwatch.status === 'running';
  const reversed = [...stopwatch.laps].reverse();

  const commitRename = () => {
    onRename(stopwatch.id, name.trim());
    setRenaming(false);
  };

  return (
    <article className="stopwatch">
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
                aria-label="Stopwatch name"
                onChange={(event) => setName(event.target.value)}
                onBlur={commitRename}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitRename();
                  if (event.key === 'Escape') {
                    setName(stopwatch.label);
                    setRenaming(false);
                  }
                }}
              />
            ) : (
              <div className="timer__label">
                {stopwatch.label || 'Stopwatch'}
                <button
                  type="button"
                  className="icon-btn icon-btn--tiny"
                  onClick={() => setRenaming(true)}
                  aria-label="Rename stopwatch"
                  title="Rename stopwatch"
                >
                  <PencilIcon size={13} />
                </button>
              </div>
            )}
            <div className="timer__sound">
              {stopwatch.laps.length} {stopwatch.laps.length === 1 ? 'lap' : 'laps'}
            </div>
          </div>
          <span className={`chip ${running ? 'chip--live' : ''}`}>{running ? 'Running' : 'Paused'}</span>
        </div>
        <div className="stopwatch__time">{formatStopwatch(elapsed)}</div>
      </div>

      <div className="timer__actions">
        <button type="button" className="btn btn--sm btn--primary" onClick={() => onToggle(stopwatch.id)}>
          {running ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
          {running ? 'Pause' : stopwatch.elapsed > 0 ? 'Resume' : 'Start'}
        </button>
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => onLap(stopwatch.id)}
          disabled={!running}
        >
          <FlagIcon size={13} /> Lap
        </button>
        <span className="timer__spacer" />
        <button
          type="button"
          className="icon-btn"
          onClick={() => onReset(stopwatch.id)}
          aria-label="Reset stopwatch"
          title="Reset stopwatch"
        >
          <ResetIcon size={16} />
        </button>
        <DeleteButton label="stopwatch" onConfirm={() => onDelete(stopwatch.id)} />
      </div>

      {reversed.length > 0 && (
        <div className="laps">
          {reversed.map((total, index) => {
            const previous = index === reversed.length - 1 ? 0 : reversed[index + 1];
            const lapNumber = stopwatch.laps.length - index;
            return (
              <div className="lap" key={lapNumber}>
                <span className="lap__label">Lap {lapNumber}</span>
                <span className="lap__split">{formatStopwatch(total - previous)}</span>
                <span className="lap__total">{formatStopwatch(total)}</span>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
