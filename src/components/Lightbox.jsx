import { useEffect, useRef } from 'react';
import { useDialog } from '../lib/useDialog.js';
import { useScrollLock } from '../lib/scrollLock.js';
import { IconButton } from './m3/index.jsx';
import { Icon } from './Icons.jsx';

export default function Lightbox({ items, index, onClose, onGo }) {
  const dlg = useRef(null);
  useScrollLock(index != null); useDialog(dlg, index != null);
  useEffect(() => {
    if (index == null) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') onGo((index + 1) % items.length); if (e.key === 'ArrowLeft') onGo((index - 1 + items.length) % items.length); };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [index, items, onClose, onGo]);
  if (index == null) return null;
  const it = items[index];
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onClick={onClose} ref={dlg}>
      <IconButton tonal className="lb-btn lb-close" label="Close" onClick={(e) => { e.stopPropagation(); onClose(); }}>{Icon.close}</IconButton>
      <IconButton tonal className="lb-btn lb-prev" label="Previous image" onClick={(e) => { e.stopPropagation(); onGo((index - 1 + items.length) % items.length); }}>{Icon.back}</IconButton>
      <IconButton tonal className="lb-btn lb-next" label="Next image" onClick={(e) => { e.stopPropagation(); onGo((index + 1) % items.length); }}>{Icon.arrow}</IconButton>
      <figure className="lb-fig" onClick={(e) => e.stopPropagation()}><img src={it.src} alt={it.title} /><figcaption>{it.title}</figcaption></figure>
    </div>
  );
}
