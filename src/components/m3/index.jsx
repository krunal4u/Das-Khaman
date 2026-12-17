// Thin React wrappers around Google's Material Web (@material/web, Material Design 3) custom elements.
// Rules of the bridge: strings/numbers go through as attributes, booleans / `value` / `selected` / `checked` are set as
// element PROPERTIES (an attribute of "false" would still be truthy), and non-React events (input, change, closed ...)
// are attached with addEventListener. Everything stays controlled by React state.
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { lockScroll } from '../../lib/scrollLock.js';

import '@material/web/button/filled-button.js';
import '@material/web/button/outlined-button.js';
import '@material/web/button/text-button.js';
import '@material/web/button/filled-tonal-button.js';
import '@material/web/iconbutton/icon-button.js';
import '@material/web/iconbutton/filled-tonal-icon-button.js';
import '@material/web/textfield/outlined-text-field.js';
import '@material/web/textfield/filled-text-field.js';
import '@material/web/select/outlined-select.js';
import '@material/web/select/select-option.js';
import '@material/web/chips/chip-set.js';
import '@material/web/chips/filter-chip.js';
import '@material/web/chips/assist-chip.js';
import '@material/web/switch/switch.js';
import '@material/web/checkbox/checkbox.js';
import '@material/web/radio/radio.js';
import '@material/web/dialog/dialog.js';
import '@material/web/tabs/tabs.js';
import '@material/web/tabs/primary-tab.js';
import '@material/web/divider/divider.js';
import '@material/web/progress/circular-progress.js';
import '@material/web/progress/linear-progress.js';
import '@material/web/ripple/ripple.js';
import '@material/web/elevation/elevation.js';
import '@material/web/fab/fab.js';
import '@material/web/menu/menu.js';
import '@material/web/menu/menu-item.js';
import '@material/web/list/list.js';
import '@material/web/list/list-item.js';
import '@material/web/slider/slider.js';
import '@material/web/labs/badge/badge.js';
import '@material/web/labs/navigationbar/navigation-bar.js';
import '@material/web/labs/navigationtab/navigation-tab.js';
import '@material/web/labs/navigationdrawer/navigation-drawer.js';
import '@material/web/labs/card/elevated-card.js';
import '@material/web/labs/card/filled-card.js';
import '@material/web/labs/card/outlined-card.js';
import '@material/web/labs/segmentedbuttonset/outlined-segmented-button-set.js';
import '@material/web/labs/segmentedbutton/outlined-segmented-button.js';

const ATTR = { supportingText: 'supporting-text', errorText: 'error-text', inputMode: 'inputmode', autoComplete: 'autocomplete', maxLength: 'maxlength', minLength: 'minlength', hasLeadingIcon: 'has-leading-icon', hasTrailingIcon: 'has-trailing-icon', prefixText: 'prefix-text', suffixText: 'suffix-text', noAsterisk: 'no-asterisk', trailingIcon: 'trailing-icon', hasIcon: 'has-icon', activeIndex: 'active-index' };
// React-managed events (delegated by React): leave those alone. Everything else on* is a native custom-element event.
const REACT_EVENTS = new Set(['onClick', 'onKeyDown', 'onKeyUp', 'onFocus', 'onBlur', 'onMouseEnter', 'onMouseLeave', 'onPointerDown', 'onTouchStart', 'onSubmit', 'onAuxClick']);
const PROPS = new Set(['value', 'selected', 'checked', 'activeTabIndex', 'open', 'indeterminate', 'errorText', 'error']);

function make(tag, defaults = {}) {
  return forwardRef(function M3(props, fwd) {
    const { className, children, ...rest } = { ...defaults, ...props };
    const ref = useRef(null);
    useImperativeHandle(fwd, () => ref.current);
    const attrs = {}, setp = {}, evs = {};
    for (const [k, v] of Object.entries(rest)) {
      if (/^on[A-Z]/.test(k) && !REACT_EVENTS.has(k)) evs[k.slice(2).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()] = v;
      else if (typeof v === 'boolean' || PROPS.has(k)) setp[k] = v;
      else if (v != null) attrs[ATTR[k] || k] = v;
    }
    if (typeof setp.error === 'string') delete setp.error;
    useLayoutEffect(() => {
      const el = ref.current; if (!el) return;
      for (const [k, v] of Object.entries(setp)) { if (v !== undefined && el[k] !== v) el[k] = v; }
    });
    const evRef = useRef(evs); evRef.current = evs;
    const names = Object.keys(evs).join('|');
    useEffect(() => {
      const el = ref.current; if (!el) return undefined;
      const subs = names.split('|').filter(Boolean).map((n) => { const f = (e) => evRef.current[n] && evRef.current[n](e); el.addEventListener(n, f); return [n, f]; });
      return () => subs.forEach(([n, f]) => el.removeEventListener(n, f));
    }, [names]);
    return createElement(tag, { ...attrs, class: className || undefined, ref }, children);
  });
}

export const Divider = make('md-divider');
export const Ripple = make('md-ripple');
export const Elevation = make('md-elevation');
export const Spinner = make('md-circular-progress', { indeterminate: true });
export const Progress = make('md-linear-progress');
export const Tabs = make('md-tabs');
export const Tab = make('md-primary-tab');
export const ChipSet = make('md-chip-set');
export const FilterChip = make('md-filter-chip');
export const AssistChip = make('md-assist-chip');
export const Radio = make('md-radio');
export const Checkbox = make('md-checkbox');
export const Switch = make('md-switch');
export const SelectOption = make('md-select-option');
export const MdDialog = make('md-dialog');
export const Fab = make('md-fab');
export const Menu = make('md-menu');
export const MenuItem = make('md-menu-item');
export const List = make('md-list');
export const ListItem = make('md-list-item');
export const Slider = make('md-slider');
export const Badge = make('md-badge');
export const NavBar = make('md-navigation-bar');
export const NavTab = make('md-navigation-tab');
export const NavDrawer = make('md-navigation-drawer');
export const ElevatedCard = make('md-elevated-card');
export const FilledCard = make('md-filled-card');
export const OutlinedCard = make('md-outlined-card');
export const SegmentedSet = make('md-outlined-segmented-button-set');
export const Segment = make('md-outlined-segmented-button');

const BTN = { filled: 'md-filled-button', outlined: 'md-outlined-button', text: 'md-text-button', tonal: 'md-filled-tonal-button' };
const BtnEls = Object.fromEntries(Object.entries(BTN).map(([k, t]) => [k, make(t)]));
// <Button to="/shop"> navigates inside the SPA but keeps a real href (open in new tab, copy link). `icon` renders in the icon slot.
export const Button = forwardRef(function Button({ variant = 'filled', to, href, icon, trailing, onClick, children, ...p }, ref) {
  const nav = useNavigate();
  const El = BtnEls[variant] || BtnEls.filled;
  const target = to || href;
  const click = (e) => {
    onClick && onClick(e);
    if (to && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !p.target) { e.preventDefault(); nav(to); }
  };
  return (
    <El ref={ref} {...p} href={target || undefined} trailing-icon={trailing ? '' : undefined} onClick={click}>
      {icon ? <span slot="icon" className="m3-ico" aria-hidden="true">{icon}</span> : null}
      {children}
      {trailing ? <span slot="icon" className="m3-ico" aria-hidden="true">{trailing}</span> : null}
    </El>
  );
});

const IconBtnEl = make('md-icon-button');
const TonalIconBtnEl = make('md-filled-tonal-icon-button');
export const IconButton = forwardRef(function IconButton({ tonal, to, label, children, onClick, ...p }, ref) {
  const nav = useNavigate();
  const El = tonal ? TonalIconBtnEl : IconBtnEl;
  const click = (e) => { onClick && onClick(e); if (to && !e.defaultPrevented) { e.preventDefault(); nav(to); } };
  return <El ref={ref} aria-label={label} href={to || p.href || undefined} {...p} onClick={click}>{children}</El>;
});

const OutlinedTF = make('md-outlined-text-field');
const FilledTF = make('md-filled-text-field');
// Controlled text field. onChange(value, event). Enter submits the surrounding form (single-line fields only).
export const TextField = forwardRef(function TextField({ variant = 'outlined', value, onChange, onKeyDown, type = 'text', multiline, rows, className = '', ...p }, ref) {
  const El = variant === 'filled' ? FilledTF : OutlinedTF;
  const inner = useRef(null);
  useImperativeHandle(ref, () => inner.current);
  const key = (e) => {
    onKeyDown && onKeyDown(e);
    if (e.key === 'Enter' && !e.defaultPrevented && !multiline && type !== 'textarea' && !e.nativeEvent.isComposing) {
      const f = inner.current && inner.current.form;
      if (f) { e.preventDefault(); f.requestSubmit(); }
    }
  };
  return <El ref={inner} className={'m3-tf ' + className} type={multiline ? 'textarea' : type} rows={multiline ? (rows || 3) : undefined} value={value == null ? '' : String(value)} onInput={(e) => onChange && onChange(e.target.value, e)} onKeyDown={key} {...p} />;
});

const SelectEl = make('md-outlined-select');
// options: [{ value, label }] or [value]. onChange(value, event)
export function Select({ options = [], value, onChange, className = '', children, ...p }) {
  return (
    <SelectEl key={options.map((o) => (typeof o === 'object' ? o.value : o)).join('|')} className={'m3-tf ' + className} value={value == null ? '' : String(value)} onChange={(e) => onChange && onChange(e.target.value, e)} {...p}>
      {options.map((o) => { const v = typeof o === 'object' ? o.value : o, l = typeof o === 'object' ? o.label : o; return <SelectOption key={v} value={String(v)} selected={String(v) === String(value)}><div slot="headline">{l}</div></SelectOption>; })}
      {children}
    </SelectEl>
  );
}

// A switch with its label. onChange(boolean). The whole row is the tap target.
export function SwitchField({ label, selected, onChange, disabled, hint, className = '' }) {
  return (
    <label className={'m3-sf ' + className}>
      <span className="m3-sf-t"><b>{label}</b>{hint ? <small>{hint}</small> : null}</span>
      <Switch selected={!!selected} disabled={!!disabled} aria-label={label} onChange={(e) => onChange && onChange(e.target.selected)} />
    </label>
  );
}
export function CheckField({ label, checked, onChange, disabled, className = '', children }) {
  return (
    <label className={'m3-cf ' + className}>
      <Checkbox checked={!!checked} disabled={!!disabled} aria-label={label} onChange={(e) => onChange && onChange(e.target.checked, e)} />
      <span className="m3-cf-t">{children || label}</span>
    </label>
  );
}
export function RadioField({ label, name, checked, value, onChange, disabled, className = '', children }) {
  return (
    <label className={'m3-cf ' + className}>
      <Radio name={name} value={value} checked={!!checked} disabled={!!disabled} aria-label={label} onChange={(e) => onChange && onChange(e)} />
      <span className="m3-cf-t">{children || label}</span>
    </label>
  );
}

// Filter chips: options [{ value, label, count? }]. Single-select (value) or multi (values).
export function ChipFilter({ options, value, onChange, label, className = '' }) {
  return (
    <ChipSet className={'m3-chips ' + className} aria-label={label} role="group">
      {options.map((o) => (
        <FilterChip key={o.value} label={o.label + (o.count != null ? ' (' + o.count + ')' : '')} selected={value === o.value} onClick={() => onChange(o.value)} />
      ))}
    </ChipSet>
  );
}

// Tabs bridged to a controlled index/value. items: [{ value, label }]
export function TabBar({ items, value, onChange, label, className = '' }) {
  const idx = Math.max(0, items.findIndex((t) => t.value === value));
  return (
    <Tabs className={'m3-tabs ' + className} aria-label={label} activeTabIndex={idx} onChange={(e) => { const i = e.target.activeTabIndex; if (items[i] && items[i].value !== value) onChange(items[i].value); }}>
      {items.map((t) => <Tab key={t.value} aria-label={t.label}>{t.label}</Tab>)}
    </Tabs>
  );
}

// Confirm / alert dialog built on <md-dialog>. open + onClose; resolves via onConfirm. Scroll is locked while open and ALWAYS released.
export function ConfirmDialog({ open, title, children, confirmLabel = 'Continue', cancelLabel = 'Cancel', danger, onConfirm, onClose }) {
  const ref = useRef(null);
  const rel = useRef(null);
  const releaseLock = () => { if (rel.current) { rel.current(); rel.current = null; } };
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    if (open && !el.open) { el.show(); }
    if (!open && el.open) { el.close(); }
    return undefined;
  }, [open]);
  useEffect(() => () => releaseLock(), []);
  return (
    <MdDialog ref={ref} className="m3-dlg" onOpen={() => { if (!rel.current) rel.current = lockScroll(); }} onClosed={() => { releaseLock(); if (open) onClose && onClose(); }} onCancel={() => { /* Escape: closed handler syncs state */ }}>
      <div slot="headline">{title}</div>
      <form slot="content" id="m3-confirm" method="dialog">{children}</form>
      <div slot="actions">
        <Button variant="text" onClick={() => onClose && onClose()}>{cancelLabel}</Button>
        <Button variant={danger ? 'filled' : 'filled'} className={danger ? 'm3-danger' : ''} onClick={() => onConfirm && onConfirm()}>{confirmLabel}</Button>
      </div>
    </MdDialog>
  );
}
