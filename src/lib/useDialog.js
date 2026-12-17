import { useEffect } from 'react';

const SEL = 'a[href],button:not([disabled]):not([tabindex="-1"]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),md-icon-button:not([disabled]),md-filled-button:not([disabled]),md-outlined-button:not([disabled]),md-text-button:not([disabled]),md-filled-tonal-button:not([disabled]),md-outlined-text-field:not([disabled]),md-filled-text-field:not([disabled]),md-outlined-select:not([disabled]),md-checkbox:not([disabled]),md-radio:not([disabled]),md-switch:not([disabled])';

// Dialog focus management: move focus inside on open, keep Tab/Shift+Tab trapped, give focus back to the trigger on close.
export function useDialog(ref, active = true) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return undefined;
    const prev = document.activeElement;
    const list = () => [...el.querySelectorAll(SEL)].filter((x) => x.getClientRects().length);
    if (!el.contains(document.activeElement)) { const f = list(); if (f[0]) f[0].focus(); }
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const f = list(); if (!f.length) return;
      const a = f[0], z = f[f.length - 1], cur = document.activeElement;
      if (!el.contains(cur)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && cur === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && cur === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (prev && prev.isConnected && prev.focus) prev.focus(); };
  }, [ref, active]);
}
