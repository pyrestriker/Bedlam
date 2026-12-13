import { useEffect, useRef, useState } from 'react';
import { TrashIcon } from '../icons';

interface Props {
  /** Used in the labels, for example "alarm" gives "Delete alarm". */
  label: string;
  onConfirm: () => void;
}

/** A trash button that needs a second tap within three seconds. */
export function DeleteButton({ label, onConfirm }: Props) {
  const [armed, setArmed] = useState(false);
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    };
  }, []);

  const handleClick = () => {
    if (armed) {
      if (resetTimer.current !== null) {
        window.clearTimeout(resetTimer.current);
        resetTimer.current = null;
      }
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    resetTimer.current = window.setTimeout(() => {
      setArmed(false);
      resetTimer.current = null;
    }, 3000);
  };

  return (
    <button
      type="button"
      className={`icon-btn ${armed ? 'icon-btn--confirm' : ''}`}
      onClick={handleClick}
      aria-label={armed ? 'Confirm delete' : `Delete ${label}`}
      title={armed ? 'Click again to delete' : `Delete ${label}`}
    >
      {armed ? <span className="icon-btn__confirm-text">Delete?</span> : <TrashIcon size={16} />}
    </button>
  );
}
