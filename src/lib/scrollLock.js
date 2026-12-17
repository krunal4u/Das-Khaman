import { useEffect } from 'react';

// One shared, ref-counted page scroll lock for modals and the mobile menu.
// It only toggles a class on <html>; the CSS decides what that means, so it can never get "stuck" inline.
let count = 0;
const apply = () => document.documentElement.classList.toggle('is-locked', count > 0);

export function lockScroll() {
  count += 1; apply();
  let released = false;
  return () => { if (released) return; released = true; count = Math.max(0, count - 1); apply(); };
}
export function resetScrollLock() { count = 0; apply(); }
export function useScrollLock(active = true) {
  useEffect(() => (active ? lockScroll() : undefined), [active]);
}
