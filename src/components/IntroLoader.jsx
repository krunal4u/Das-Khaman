import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { lockScroll } from '../lib/scrollLock.js';
import { Button } from './m3/index.jsx';

// The ORIGINAL static-site loader (back-up/daskhaman/html/index.html), ported tween by tween from gsap to the Web Animations API
// (transform + opacity only): bowl floats down and squashes, elastic settle, frames n1..n8 crossfade with a small squash on frames 1-4,
// final lift + bounce, idle float, pulsing glow, "LOADING N%" driven by timeline progress, then the red panel slides up (1s power-ish ease).
// The original runs ~7.3s and waits for page load; here the whole timeline is compressed proportionally so run + exit fit the 2.5s cap.
// Once per session, home page only, skippable (button/Esc/Enter), skipped under reduced motion, scroll lock always released.
const FRAMES = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `/assets/img/loader/n${n}.webp`);
const HERO = ['/assets/img/hero-khaman-bowl.webp'];
const KEY = 'dk_intro_seen';
const N = FRAMES.length;
const ORIG = 1.7 + (N - 1) * 0.62 + 0.3 + 0.4 + 0.55; // 7.29s in the original
const SCALE = 0.22;                  // original seconds -> real seconds: 7.29s -> 1.6s
const DUR = ORIG * SCALE * 1000;     // ms
const EXIT_MS = 900, MAX_MS = 1600;  // original exit is 1s; run + exit = 2.5s hard cap

const seen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const mark = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ } };
export const shouldPlayIntro = () => typeof window !== 'undefined' && !seen() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const preload = (src) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = () => res(); im.decoding = 'async'; im.src = src; });

// gsap eases used by the original
const clamp = (u) => Math.max(0, Math.min(1, u));
const pow3in = (u) => u * u * u;
const pow1out = (u) => 1 - (1 - u) * (1 - u);
const pow2out = (u) => 1 - (1 - u) ** 3;
const elastic = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 2 ** (-10 * u) * Math.sin((u * 2 * Math.PI) / 0.5) + 1); // elastic.out(1, .5)
const bounce = (u) => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) { u -= 1.5 / d; return n * u * u + 0.75; } if (u < 2.5 / d) { u -= 2.25 / d; return n * u * u + 0.9375; } u -= 2.625 / d; return n * u * u + 0.984375; };
const SINE = 'cubic-bezier(.37,0,.63,1)'; // sine.inOut
const T_F = (k) => 1.7 + (k - 1) * 0.62;
const T_END = 1.7 + (N - 1) * 0.62;

// stage state at original-time t: yPercent, y (px), scaleX, scaleY, opacity (transform-origin 50% 100%)
function stageAt(t) {
  let yp = 0, y = 0, sx = 0.97, sy = 1.04, op = 1;
  if (t < 1) { const e = pow3in(clamp(t)); yp = -130 * (1 - e); op = e; }
  if (t >= 1) {
    const a = pow1out(clamp((t - 1) / 0.12)); sx = 0.97 + (1.03 - 0.97) * a; sy = 1.04 + (0.94 - 1.04) * a;
    if (t >= 1.12) { const b = elastic(clamp((t - 1.12) / 0.6)); sx = 1.03 + (1 - 1.03) * b; sy = 0.94 + (1 - 0.94) * b; }
  }
  for (let k = 1; k <= 4; k++) { const s = T_F(k) + 0.12; if (t >= s && t <= s + 0.45) sy = 0.982 + 0.018 * elastic((t - s) / 0.45); }
  if (t >= T_END) { y = t < T_END + 0.3 ? -10 * pow2out((t - T_END) / 0.3) : -10 * (1 - bounce(clamp((t - T_END - 0.3) / 0.4))); }
  return { yp, y, sx, sy, op };
}
const stageFrames = () => {
  const out = [], steps = Math.round(ORIG / 0.02);
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(ORIG, i * 0.02), s = stageAt(t);
    out.push({ offset: t / ORIG, opacity: +s.op.toFixed(4), transform: `translate3d(0,${s.yp.toFixed(3)}%,0) translate3d(0,${s.y.toFixed(3)}px,0) scale(${s.sx.toFixed(4)},${s.sy.toFixed(4)})` });
  }
  return out;
};
const o = (t) => clamp(t / ORIG);
const frameFrames = (k) => { // each new frame fades in over the last; the old one fades out underneath, a beat later
  const kf = [];
  if (k === 0) kf.push({ offset: 0, opacity: 1 });
  else kf.push({ offset: 0, opacity: 0 }, { offset: o(T_F(k)), opacity: 0, easing: SINE }, { offset: o(T_F(k) + 0.3), opacity: 1 });
  if (k < N - 1) kf.push({ offset: o(T_F(k + 1) + 0.14), opacity: 1, easing: SINE }, { offset: o(T_F(k + 1) + 0.14 + 0.28), opacity: 0 }, { offset: 1, opacity: 0 });
  else kf.push({ offset: 1, opacity: 1 });
  return kf;
};

export default function IntroLoader() {
  const { pathname } = useLocation();
  const [phase, setPhase] = useState(() => (pathname === '/' && shouldPlayIntro() ? 'run' : 'done'));
  const stage = useRef(null), pct = useRef(null), glow = useRef(null), frames = useRef([]);
  const finish = useRef(() => {});

  useEffect(() => {
    if (phase !== 'run') return undefined;
    const release = lockScroll();
    let dead = false, raf = 0, ready = false, master = null;
    const anims = [];
    performance.mark('intro-start');
    try {
      const opt = { duration: DUR, fill: 'both' };
      master = stage.current.animate(stageFrames(), { ...opt, easing: 'linear' });
      anims.push(master);
      frames.current.forEach((el, k) => anims.push(el.animate(frameFrames(k), opt)));
      // idle float (y -= 5, yoyo, sine) layered on top of the master with additive compositing, from original t = 2s
      anims.push(stage.current.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,-5px,0)' }],
        { duration: 2.2 * SCALE * 1000, delay: 2 * SCALE * 1000, iterations: Infinity, direction: 'alternate', easing: SINE, composite: 'add' }));
      // glow pulse: scale 1.12 / opacity .7 -> .9, yoyo forever
      anims.push(glow.current.animate([{ transform: 'scale(1)', opacity: 0.7 }, { transform: 'scale(1.12)', opacity: 0.9 }],
        { duration: 1600, iterations: Infinity, direction: 'alternate', easing: SINE }));
    } catch { /* WAAPI missing: the CSS fallback shows the finished bowl */ }

    const lift = () => {
      if (dead) return; dead = true; cancelAnimationFrame(raf);
      mark(); performance.mark('intro-lift');
      if (pct.current) pct.current.textContent = '100%';
      setPhase('out');
    };
    finish.current = lift;
    // preload only the first frame + hero dish; the other frames stream in while the bowl is dropping (hard timeout)
    Promise.race([Promise.all([preload(FRAMES[0]), ...HERO.map(preload)]), new Promise((r) => setTimeout(r, MAX_MS - 600))]).then(() => { ready = true; });
    FRAMES.slice(1).forEach(preload);
    const t0 = performance.now();
    const tick = (now) => {
      const el = now - t0;
      const p = master && master.currentTime != null ? Math.min(1, master.currentTime / DUR) : Math.min(1, el / DUR);
      if (pct.current) pct.current.textContent = Math.round(p * 100) + '%';
      if ((p >= 1 && ready) || el >= MAX_MS) { lift(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') lift(); };
    document.addEventListener('keydown', onKey);
    const guard = setTimeout(lift, MAX_MS + 300);
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(guard); document.removeEventListener('keydown', onKey); anims.forEach((a) => { try { a.cancel(); } catch { /* gone */ } }); release(); };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'out') return undefined;
    const t = setTimeout(() => {
      performance.mark('intro-end');
      try { performance.measure('intro-total', 'intro-start', 'intro-end'); } catch { /* marks missing */ }
      setPhase('done');
    }, EXIT_MS + 60);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    document.documentElement.classList.toggle('intro-on', phase !== 'done');
    return () => document.documentElement.classList.remove('intro-on');
  }, [phase]);

  if (phase === 'done') return null;
  return (
    <div className={'intro' + (phase === 'out' ? ' out' : '')} role="status" aria-live="polite" aria-label="Loading Das Khaman">
      <p className="lb-txt"><span>Loading</span> <b ref={pct}>0%</b></p>
      <div ref={glow} className="lg-glow" aria-hidden="true" />
      <div ref={stage} className="lg-stage" aria-hidden="true">
        {FRAMES.map((s, k) => <img key={s} ref={(el) => { frames.current[k] = el; }} className="lg-f" style={{ zIndex: k + 1 }} src={s} alt="" width="737" height="781" decoding="async" fetchpriority={k === 0 ? 'high' : undefined} />)}
      </div>
      <Button className="intro-skip" variant="outlined" onClick={() => finish.current()}>Skip</Button>
    </div>
  );
}
