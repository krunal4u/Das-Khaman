import { useEffect } from 'react';

// Adds `.in` to every [data-rv] inside `root` once it scrolls into view. Content is visible by default; it is only
// hidden (via .js-anim on the root) after IntersectionObserver exists, and everything is revealed on error / reduced motion.
export function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current; if (!root) return undefined;
    const els = [...root.querySelectorAll('[data-rv]')];
    const all = () => els.forEach((e) => e.classList.add('in'));
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { all(); return undefined; }
    let io;
    try {
      io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
      root.classList.add('js-anim'); els.forEach((e) => io.observe(e));
    } catch { all(); }
    const safety = setTimeout(all, 15000);
    return () => { clearTimeout(safety); io && io.disconnect(); root.classList.remove('js-anim'); };
  }, [rootRef]);
}

export function CountUp({ to, ms = 1400 }) {
  const ref = (el) => {
    if (!el || el.dataset.done) return;
    el.dataset.done = '1'; el.textContent = String(to);
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const step = (n) => { const p = Math.min(1, (n - t0) / ms); el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
      el.textContent = '0'; requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(el);
  };
  return <span ref={ref} aria-label={String(to)}>{to}</span>;
}
