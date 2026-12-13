import { TimerIcon } from '../icons';

interface Props {
  label: string;
  soundName: string;
  onRestart: () => void;
  onStop: () => void;
}

export function TimerDoneScreen({ label, soundName, onRestart, onStop }: Props) {
  return (
    <div className="ring ring--timer" role="dialog" aria-modal="true" aria-label="Timer finished">
      <div className="ring__card">
        <div className="ring__pulse" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <p className="ring__eyebrow">Timer finished</p>
        <h2 className="ring__label">{label || 'Timer'}</h2>
        <p className="ring__sound">
          <TimerIcon size={14} />
          {soundName}
        </p>
        <div className="ring__actions">
          <button type="button" className="btn btn--ghost btn--lg" onClick={onStop}>
            Stop
          </button>
          <button type="button" className="btn btn--primary btn--lg" onClick={onRestart}>
            Start again
          </button>
        </div>
      </div>
    </div>
  );
}
