import { useCallback, useEffect, useRef, useState } from 'react';
import { useScrollLock } from './scrollLock.js';
import { useDialog } from './useDialog.js';

// Shared behaviour of the dish popup and branch chooser: page scroll lock (always released on unmount), focus trap + restore,
// Escape / backdrop close, and a short closing animation before the parent unmounts the dialog.
// `close` is STABLE (onClose lives in a ref) so parent re-renders (cart updates, live refreshes) can never reset the animation.
export function useSheet(onClose, active = true) {
  const ref = useRef(null);
  const [closing, setClosing] = useState(false);
  const done = useRef(false);
  const cb = useRef(onClose); cb.current = onClose;
  const timer = useRef();
  useScrollLock(active); useDialog(ref, active);
  const close = useCallback((after, delay = 0) => {
    if (done.current) return; done.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go = () => { setClosing(true); timer.current = setTimeout(() => { cb.current && cb.current(); after && after(); }, reduce ? 0 : 200); };
    if (delay && !reduce) timer.current = setTimeout(go, delay); else go();
  }, []);
  useEffect(() => {
    if (!active) return undefined;
    done.current = false;
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); clearTimeout(timer.current); };
  }, [active, close]);
  return { ref, closing, close };
}
