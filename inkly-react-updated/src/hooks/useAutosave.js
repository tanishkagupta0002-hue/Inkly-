import { useEffect, useRef, useState } from 'react';

// Saves `value` a short time after the user stops typing (debounce).
// Nothing is saved if the value has not changed since the last successful save.
export default function useAutosave(value, onSave, { delay = 1500, enabled = true } = {}) {
  const [status, setStatus] = useState('idle'); // idle | saving | saved | error
  const [savedAt, setSavedAt] = useState(null);
  const lastSaved = useRef(JSON.stringify(value));
  const saveRef = useRef(onSave);

  // Keep the latest save function without restarting the timer when it changes.
  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (!enabled) return undefined;
    const snapshot = JSON.stringify(value);
    if (snapshot === lastSaved.current) return undefined;

    setStatus('saving');
    const timer = setTimeout(async () => {
      try {
        await saveRef.current(value);
        lastSaved.current = snapshot;
        setSavedAt(new Date());
        setStatus('saved');
      } catch {
        setStatus('error');
      }
    }, delay);

    // Cleanup: every keystroke cancels the pending save and schedules a new one.
    return () => clearTimeout(timer);
  }, [value, delay, enabled]);

  return { status, savedAt };
}
