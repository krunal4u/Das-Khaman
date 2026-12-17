// Admin building blocks on top of the shared Material 3 wrappers: icons, dialog, confirm.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Button, MdDialog } from '../components/m3/index.jsx';
import { lockScroll } from '../lib/scrollLock.js';

const Svg = ({ children, size = 24, sw = 2 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export const AI = {
  dash: <Svg><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></Svg>,
  orders: <Svg><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></Svg>,
  menu: <Svg><path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1.5-3 4-3 7h3" /></Svg>,
  settings: <Svg><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></Svg>,
  store: <Svg><path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3" /></Svg>,
  team: <Svg><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></Svg>,
  mail: <Svg><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></Svg>,
  user: <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>,
  bell: <Svg><path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" /></Svg>,
  bellOff: <Svg><path d="M6 17V11a6 6 0 0 1 9-5.2M18 11v6l2 2H4M10 21h4M3 3l18 18" /></Svg>,
  more: <Svg><circle cx="12" cy="5" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="12" cy="19" r="1.4" /></Svg>,
  out: <Svg><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Svg>,
  ext: <Svg><path d="M14 4h6v6M20 4l-9 9M18 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></Svg>,
  plus: <Svg size={20} sw={2.4}><path d="M12 5v14M5 12h14" /></Svg>,
  close: <Svg size={20} sw={2.2}><path d="M6 6l12 12M18 6 6 18" /></Svg>,
  search: <Svg size={20} sw={1.8}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></Svg>,
  download: <Svg size={20}><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></Svg>,
  edit: <Svg size={20}><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></Svg>,
  phone: <Svg size={18}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></Svg>,
  clock: <Svg size={18}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>,
  note: <Svg size={18}><path d="M5 4h14v12l-4 4H5z" /><path d="M15 20v-4h4M8 9h8M8 13h5" /></Svg>,
  check: <Svg size={18} sw={2.6}><path d="M5 12l5 5 9-10" /></Svg>,
  del: <Svg size={20}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Svg>,
};

// Generic modal on <md-dialog>: mount it to open it. Scroll lock is taken on mount and ALWAYS released (close, Escape, unmount).
export function Dlg({ title, onClose, children, actions, wide, className = '', formId }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const release = lockScroll(); let done = false;
    const closed = () => { if (done) return; done = true; release(); onClose && onClose(); };
    el.addEventListener('closed', closed);
    el.show();
    return () => { el.removeEventListener('closed', closed); if (!done) { done = true; release(); } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MdDialog ref={ref} className={'ad-dlg ' + (wide ? 'wide ' : '') + className} aria-label={typeof title === 'string' ? title : undefined}>
      <div slot="headline">{title}</div>
      {formId ? children : <div slot="content">{children}</div>}
      <div slot="actions">{actions}</div>
    </MdDialog>
  );
}

// Promise based confirm dialog (replaces window.confirm): const ok = await confirm({ title, text, confirmLabel, danger })
const CC = createContext(() => Promise.resolve(false));
export const useConfirm = () => useContext(CC);
export function ConfirmHost({ children }) {
  const [q, setQ] = useState(null);
  const res = useRef(null);
  const confirm = useCallback((o) => new Promise((r) => { res.current = r; setQ(typeof o === 'string' ? { text: o } : o); }), []);
  const end = (v) => { const r = res.current; res.current = null; setQ(null); r && r(v); };
  return (
    <CC.Provider value={confirm}>
      {children}
      {q && <Dlg title={q.title || 'Are you sure?'} onClose={() => end(false)}
        actions={<><Button variant="text" onClick={() => end(false)}>{q.cancelLabel || 'Cancel'}</Button><Button variant="filled" className={q.danger ? 'm3-danger' : ''} onClick={() => end(true)}>{q.confirmLabel || 'Continue'}</Button></>}>
        <p className="ad-dlg-p">{q.text}</p></Dlg>}
    </CC.Provider>
  );
}
