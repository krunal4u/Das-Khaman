
/* Shared inline SVG icons (kept in their own module so pages and components can import them without circular imports). */
const Svg = ({ children, size = 22, sw = 2 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);
export const Icon = {
  order: <Svg><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 8a3 3 0 0 1 6 0" /></Svg>,
  story: <Svg><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16z" /><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /></Svg>,
  event: <Svg><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></Svg>,
  pin: <Svg><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></Svg>,
  cart: <Svg><path d="M3 4h2.2l2.1 10.2a1 1 0 0 0 1 .8h8.4a1 1 0 0 0 1-.8L19 8H6.2" /><circle cx="9.5" cy="19.2" r="1.3" /><circle cx="16.5" cy="19.2" r="1.3" /></Svg>,
  plus: <Svg size={18} sw={2.4}><path d="M12 5v14M5 12h14" /></Svg>,
  minus: <Svg size={18} sw={2.4}><path d="M5 12h14" /></Svg>,
  close: <Svg size={20} sw={2.2}><path d="M6 6l12 12M18 6 6 18" /></Svg>,
  arrow: <Svg size={20} sw={2.2}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>,
  back: <Svg size={20} sw={2.2}><path d="M19 12H5M11 6l-6 6 6 6" /></Svg>,
  search: <Svg size={20} sw={1.8}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></Svg>,
  info: <Svg size={16}><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></Svg>,
  clock: <Svg size={20} sw={1.8}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>,
  store: <Svg size={22} sw={1.8}><path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3" /></Svg>,
  track: <Svg><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7.5" cy="17.5" r="1.7" /><circle cx="17.5" cy="17.5" r="1.7" /></Svg>,
  phone: <Svg><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></Svg>,
  menu: <Svg><path d="M4 7h16M4 12h16M4 17h16" /></Svg>,
  check: <Svg size={22} sw={2.6}><path d="M5 12l5 5 9-10" /></Svg>,
};

