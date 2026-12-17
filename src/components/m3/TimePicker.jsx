// Material 3 time picker (https://m3.material.io/components/time-pickers/specs) built from @material/web pieces.
// @material/web ships no time picker, so the dial is an SVG; everything is constrained to the store's REAL slots.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MdDialog, Button, IconButton, TextField } from './index.jsx';
import { lockScroll } from '../../lib/scrollLock.js';

const C = 128, R = 100; // dial centre and number-ring radius (256px dial)
const pad = (n) => String(n).padStart(2, '0');
const KEYBOARD = <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></svg>;
const CLOCK = <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
export const CLOCK_ICON = CLOCK;

const to24 = (h12, ap) => (h12 % 12) + (ap === 'PM' ? 12 : 0);
const split = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(v || ''); if (!m) return null; const h = +m[1]; return { h12: h % 12 || 12, mm: +m[2], ap: h >= 12 ? 'PM' : 'AM' }; };
const pol = (deg, r) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];

export default function TimePicker({ open, value, slots = [], onCancel, onConfirm, title = 'Select time' }) {
  const dlg = useRef(null), dial = useRef(null), rel = useRef(null), done = useRef(false);
  const [h12, setH] = useState(12), [mm, setM] = useState(0), [ap, setAp] = useState('AM');
  const [mode, setMode] = useState('hour'), [kb, setKb] = useState(false), [live, setLive] = useState('');
  const [th, setTh] = useState(''), [tm, setTm] = useState('');
  const set = useMemo(() => new Set(slots), [slots]);
  const hoursOk = useMemo(() => { const s = new Set(); slots.forEach((t) => s.add(parseInt(t, 10))); return s; }, [slots]);
  const minsOk = useCallback((h24) => slots.filter((t) => parseInt(t, 10) === h24).map((t) => +t.slice(3, 5)), [slots]);
  const apOk = (p) => slots.some((t) => (parseInt(t, 10) >= 12) === (p === 'PM'));
  const h24 = to24(h12, ap), valid = set.has(pad(h24) + ':' + pad(mm));

  // sync state when opened
  useEffect(() => {
    if (!open) return;
    const s = split(value && set.has(value) ? value : slots[0]) || { h12: 12, mm: 0, ap: 'AM' };
    setH(s.h12); setM(s.mm); setAp(s.ap); setMode('hour'); setKb(false); setLive(''); setTh(String(s.h12)); setTm(pad(s.mm));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // show / close the md-dialog; scroll lock is always released
  const release = () => { if (rel.current) { rel.current(); rel.current = null; } };
  useEffect(() => {
    const el = dlg.current; if (!el) return undefined;
    if (open && !el.open) { done.current = false; el.show(); } else if (!open && el.open) el.close();
    return undefined;
  }, [open]);
  useEffect(() => () => release(), []);

  const hourEnabled = (n) => hoursOk.has(to24(n, ap));
  const minEnabled = (m) => minsOk(h24).includes(m);
  const nearest = (cands, target, mod) => { let best = null, bd = 1e9; cands.forEach((c) => { let d = Math.abs(c - target); d = Math.min(d, mod - d); if (d < bd) { bd = d; best = c; } }); return best; };
  const pickHour = (n, advance) => {
    setH(n); setTh(String(n)); setLive('Hour ' + n);
    const ms = minsOk(to24(n, ap)); if (!ms.includes(mm) && ms.length) { setM(ms[0]); setTm(pad(ms[0])); }
    if (advance) setMode('minute');
  };
  const pickMin = (m) => { setM(m); setTm(pad(m)); setLive('Minute ' + pad(m)); };
  const toggleAp = (p) => {
    if (!apOk(p)) return; setAp(p);
    const hs = [...hoursOk].filter((h) => (h >= 12) === (p === 'PM'));
    if (!hoursOk.has(to24(h12, p)) && hs.length) { const n = hs[0] % 12 || 12; setH(n); setTh(String(n)); const ms = minsOk(hs[0]); setM(ms[0] ?? 0); setTm(pad(ms[0] ?? 0)); }
    else { const ms = minsOk(to24(h12, p)); if (!ms.includes(mm) && ms.length) { setM(ms[0]); setTm(pad(ms[0])); } }
  };

  // dial pointer handling: touch-action none only on the dial itself
  const fromPoint = (e, commit) => {
    const r = dial.current.getBoundingClientRect(), k = 256 / r.width;
    const dx = (e.clientX - r.left) * k - C, dy = (e.clientY - r.top) * k - C;
    const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    if (mode === 'hour') {
      const raw = Math.round(deg / 30) % 12 || 12, cand = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(hourEnabled);
      if (!cand.length) return; const n = hourEnabled(raw) ? raw : nearest(cand.map((x) => x % 12), raw % 12, 12) || cand[0];
      pickHour(n % 12 || 12, false);
    } else {
      const raw = Math.round(deg / 6) % 60, cand = minsOk(h24); if (!cand.length) return;
      pickMin(cand.includes(raw) ? raw : nearest(cand, raw, 60));
    }
    if (commit && mode === 'hour') setMode('minute');
  };
  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); dial.current.dataset.drag = '1'; fromPoint(e, false); };
  const move = (e) => { if (dial.current.dataset.drag) fromPoint(e, false); };
  const up = (e) => { if (!dial.current.dataset.drag) return; delete dial.current.dataset.drag; fromPoint(e, true); };
  const step = (dir) => {
    if (mode === 'hour') { const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(hourEnabled); if (!all.length) return; const i = all.indexOf(h12); pickHour(all[(i + dir + all.length) % all.length] || all[0], false); }
    else { const all = minsOk(h24); if (!all.length) return; const i = all.indexOf(mm); pickMin(all[(i + dir + all.length) % all.length]); }
  };
  const onKey = (e) => {
    if (['ArrowUp', 'ArrowRight'].includes(e.key)) { e.preventDefault(); step(1); }
    else if (['ArrowDown', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); step(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (mode === 'hour') setMode('minute'); else if (valid) confirm(); }
    else if (e.key === 'Tab' && false) e.preventDefault();
  };
  const confirm = () => { if (!valid) return; done.current = true; onConfirm && onConfirm(pad(h24) + ':' + pad(mm)); };
  const cancel = () => { done.current = true; onCancel && onCancel(); };

  // keyboard input mode
  const typed = (() => { const h = parseInt(th, 10), m = parseInt(tm, 10); if (!(h >= 1 && h <= 12 && m >= 0 && m <= 59)) return null; return { h, m }; })();
  const kbValid = typed && set.has(pad(to24(typed.h, ap)) + ':' + pad(typed.m));
  const onTh = (v) => { v = v.replace(/\D/g, '').slice(0, 2); setTh(v); const n = parseInt(v, 10); if (n >= 1 && n <= 12) setH(n); };
  const onTm = (v) => { v = v.replace(/\D/g, '').slice(0, 2); setTm(v); const n = parseInt(v, 10); if (n >= 0 && n <= 59) setM(n); };
  const okOn = kb ? !!kbValid : valid;

  const nums = mode === 'hour' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
  const sel = mode === 'hour' ? h12 : mm;
  const selDeg = mode === 'hour' ? (h12 % 12) * 30 : mm * 6;
  const [hx, hy] = pol(selDeg, R);
  const minOffRing = mode === 'minute' && mm % 5 !== 0;

  return (
    <MdDialog ref={dlg} className="tp-dlg" aria-label={title}
      onOpen={() => { if (!rel.current) rel.current = lockScroll(); }}
      onClosed={() => { release(); if (!done.current) onCancel && onCancel(); done.current = false; }}>
      <div slot="headline" className="tp-head">{title}</div>
      <div slot="content" className="tp-body">
        <div className="tp-display">
          {kb ? (
            <>
              <TextField className="tp-in" label="Hour" aria-label="Hour (1 to 12)" inputMode="numeric" value={th} onChange={onTh} error={!!(typed && !kbValid) || (th !== '' && !(parseInt(th, 10) >= 1 && parseInt(th, 10) <= 12))} />
              <span className="tp-colon" aria-hidden="true">:</span>
              <TextField className="tp-in" label="Minute" aria-label="Minute (0 to 59)" inputMode="numeric" value={tm} onChange={onTm} error={!!(typed && !kbValid) || (tm !== '' && !(parseInt(tm, 10) <= 59))} />
            </>
          ) : (
            <>
              <button type="button" className={'tp-sel' + (mode === 'hour' ? ' on' : '')} aria-pressed={mode === 'hour'} aria-label={'Hour ' + h12 + ', choose hour'} onClick={() => setMode('hour')}>{pad(h12)}</button>
              <span className="tp-colon" aria-hidden="true">:</span>
              <button type="button" className={'tp-sel' + (mode === 'minute' ? ' on' : '')} aria-pressed={mode === 'minute'} aria-label={'Minute ' + pad(mm) + ', choose minute'} onClick={() => setMode('minute')}>{pad(mm)}</button>
            </>
          )}
          <div className="tp-ap" role="group" aria-label="AM or PM">
            {['AM', 'PM'].map((p) => <button key={p} type="button" className={ap === p ? 'on' : ''} aria-pressed={ap === p} disabled={!apOk(p)} onClick={() => toggleAp(p)}>{p}</button>)}
          </div>
        </div>
        {kb ? (
          <p className={'tp-err' + (typed && !kbValid ? ' on' : '')} role="alert">{typed && !kbValid ? "That time isn't available" : ''}</p>
        ) : (
          <div className="tp-dialwrap">
            <svg ref={dial} className="tp-dial" viewBox="0 0 256 256" role="slider" tabIndex={0} aria-label={mode === 'hour' ? 'Hour' : 'Minute'} aria-orientation="horizontal"
              aria-valuemin={mode === 'hour' ? 1 : 0} aria-valuemax={mode === 'hour' ? 12 : 59} aria-valuenow={sel} aria-valuetext={mode === 'hour' ? h12 + ' o\'clock' : pad(mm) + ' minutes'}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { if (dial.current) delete dial.current.dataset.drag; }} onKeyDown={onKey}>
              <circle cx={C} cy={C} r="124" className="tp-face" />
              <circle cx={C} cy={C} r="4" className="tp-pivot" />
              <line x1={C} y1={C} x2={hx} y2={hy} className="tp-hand" />
              <circle cx={hx} cy={hy} r="24" className="tp-knob" />
              {minOffRing && <circle cx={hx} cy={hy} r="3" className="tp-dot" />}
              {nums.map((n) => {
                const [x, y] = pol(mode === 'hour' ? (n % 12) * 30 : n * 6, R); const on = mode === 'hour' ? hourEnabled(n) : minEnabled(n);
                return <text key={n} x={x} y={y} className={'tp-n' + (n === sel ? ' sel' : '') + (on ? '' : ' off')} textAnchor="middle" dominantBaseline="central" aria-hidden="true">{mode === 'hour' ? n : pad(n)}</text>;
              })}
            </svg>
          </div>
        )}
        <p className="tp-live" role="status" aria-live="polite">{live}</p>
      </div>
      <div slot="actions" className="tp-actions">
        <IconButton className="tp-mode" label={kb ? 'Switch to clock dial' : 'Switch to keyboard input'} onClick={() => { setKb(!kb); setTh(String(h12)); setTm(pad(mm)); }}>{kb ? CLOCK : KEYBOARD}</IconButton>
        <span className="tp-sp" />
        <Button variant="text" onClick={cancel}>Cancel</Button>
        <Button variant="text" disabled={!okOn} onClick={() => { if (kb && !kbValid) return; if (kb) { const t = pad(to24(typed.h, ap)) + ':' + pad(typed.m); done.current = true; onConfirm && onConfirm(t); } else confirm(); }}>OK</Button>
      </div>
    </MdDialog>
  );
}
