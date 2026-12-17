import { useEffect, useRef, useState } from 'react';
import { BOUNDARY, RIVER, SG_HIGHWAY, RING_ROAD } from './ahmedabadPaths.js';

// Decorative, non-interactive Ahmedabad outline (OpenStreetMap data, see ahmedabadPaths.js). Colour comes from `color` of the parent.
// Animation only runs while the graphic is on screen (IntersectionObserver) and never under prefers-reduced-motion.
export default function AhmedabadArt({ className = '' }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || !('IntersectionObserver' in window)) { setOn(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: '80px' }); io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <svg ref={ref} className={'amart ' + (on ? 'run ' : '') + className} viewBox="35.5 -4.2 249.8 310.5" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
      <path className="amart-o" d={BOUNDARY} pathLength="1" />
      <path className="amart-rd" d={SG_HIGHWAY} /><path className="amart-rd" d={RING_ROAD} />
      <path className="amart-r" d={RIVER} pathLength="1" />
      <circle className="amart-p" cx="160" cy="145" r="4" /><circle className="amart-p b" cx="132" cy="181" r="4" />
    </svg>
  );
}
