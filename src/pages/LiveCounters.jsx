import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import PageHero from '../components/PageHero.jsx';
import { lockScroll } from '../lib/scrollLock.js';
import { Button, IconButton, MdDialog, Select, TextField } from '../components/m3/index.jsx';
import { Icon } from '../components/Icons.jsx';

const OCC = [['Birthdays & family functions', 'A fresh, crowd-pleasing counter for every age.'], ['Weddings & receptions', 'Hot farsan served live between the celebrations.'], ['Corporate events', 'Team gatherings and office celebrations.'], ['Celebrity nights & big gatherings', 'Counters that handle large, lively crowds.']];
const STEPS = [['Tell us about your event', 'Share the date, venue, type of event and approximate guests.'], ['We confirm the details', 'Our team replies with menu options and pricing once we understand what you need.'], ['We serve it live', 'On the day, the counter and cooks serve fresh farsan while your guests watch.']];
const blank = { name: '', phone: '', email: '', event_type: '', event_date: '', guests: '', venue: '', message: '', website: '' };

export function EnquiryModal({ open, onClose }) {
  const ref = useRef(null);
  const [f, setF] = useState(blank), [st, setSt] = useState({ kind: '', text: '' }), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const rel = useRef(null);
  const unlock = () => { if (rel.current) { rel.current(); rel.current = null; } };
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.show(); if (!open && d.open) d.close(); }, [open]);
  useEffect(() => unlock, []);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setSt({ kind: '', text: '' });
    try { await api.post('/api/enquiry', f); setDone(true); setF(blank); } catch (x) { setSt({ kind: 'err', text: x.message }); } finally { setBusy(false); }
  };
  return (
    <MdDialog ref={ref} className="m3-dlg enq-dlg" onOpen={() => { if (!rel.current) rel.current = lockScroll(); }} onClosed={() => { unlock(); onClose(); setDone(false); }}>
      <div slot="headline">{done ? 'Enquiry received' : 'Check availability for your date'}</div>
      <div slot="content">
        {done ? <p>Our team will get back to you with menu options and pricing.</p> : (
          <form className="form" id="enq-form" onSubmit={send}>
            <p className="enq-lead">Tell us a little about your event. We will reply with menu options and pricing.</p>
            <div className="hp" aria-hidden="true"><label>Leave this field empty<input type="text" tabIndex="-1" autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label></div>
            <div className="row2"><TextField label="Your name" required autoComplete="name" value={f.name} onChange={set('name')} />
              <TextField label="Phone" type="tel" required autoComplete="tel" inputMode="tel" value={f.phone} onChange={set('phone')} /></div>
            <TextField label="Email" type="email" required autoComplete="email" value={f.email} onChange={set('email')} />
            <div className="row3"><Select label="Event type" required value={f.event_type} onChange={set('event_type')} options={['Wedding / reception', 'Birthday / family function', 'Corporate event', 'Celebrity night / large gathering', 'Other']} />
              <TextField label="Event date" type="date" value={f.event_date} onChange={set('event_date')} />
              <TextField label="Approx. guests" type="number" min="1" inputMode="numeric" value={f.guests} onChange={set('guests')} /></div>
            <TextField label="Venue / area" value={f.venue} onChange={set('venue')} />
            <TextField label="Anything else we should know?" multiline rows={3} value={f.message} onChange={set('message')} />
            <p className={'form-status ' + st.kind} role="status" aria-live="polite">{st.text}</p>
          </form>)}
      </div>
      <div slot="actions">
        <Button variant="text" onClick={onClose}>{done ? 'Close' : 'Cancel'}</Button>
        {!done && <Button disabled={busy} onClick={() => { const fm = document.getElementById('enq-form'); fm && fm.requestSubmit(); }}>{busy ? 'Sending…' : 'Send enquiry'}</Button>}
      </div>
    </MdDialog>
  );
}

const ICONS = [
  <svg key="a" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 21h16M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M5 17c2 1.6 3.5 1.6 5 0s3-1.6 4.5 0 3 1.6 4.5 0M12 13V9M12 3.5c1.1 1.2 1.1 2.4 0 3.2-1.1-.8-1.1-2 0-3.2z" /></svg>,
  <svg key="b" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" /></svg>,
  <svg key="c" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2" /></svg>,
  <svg key="d" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>,
];
const EVENTS = [['event-1', 'Das Khaman live khaman station with a red sign at an outdoor event'], ['event-2', 'Live counter set-up with warm lighting at dusk'], ['event-3', 'Chefs serving at a Das Khaman live counter']];

export default function LiveCounters() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHero bg="#b8410f" crumb="Live counters" title={<>Live counters<br />for every <em>occasion.</em></>} lead="Hot, fresh Gujarati farsan served live to your guests. We bring the counter, the cooks and the flavour." dish="hero-samosa">
        <div className="btn-row"><Button className="on-dark" variant="tonal" onClick={() => setOpen(true)}>Check your date</Button></div>
      </PageHero>
      <section className="sec"><div className="wrap split">
        <div className="prose"><h2>Fresh farsan, served live</h2>
          <p>Das Khaman has long been a trusted name for farsan at celebrations across Ahmedabad. Our live counters bring the same quality to your venue, with the food prepared and served while your guests watch.</p>
          <p>Share a few details about your event and our team will get back to you. Menu and pricing are confirmed once we understand what you need.</p>
          <Button onClick={() => setOpen(true)}>Send an enquiry</Button></div>
        <ul className="occasions" aria-label="Occasions we serve">
          {OCC.map(([t, p], k) => <li key={t}><span className="oc-ico" aria-hidden="true">{ICONS[k]}</span><div><h3>{t}</h3><p>{p}</p></div></li>)}
        </ul>
      </div></section>
      <section className="sec sec-tint" aria-labelledby="lhT"><div className="wrap">
        <div className="sec-head"><p className="eyebrow">How it works</p><h2 id="lhT">Three simple steps</h2></div>
        <ol className="steps">{STEPS.map(([t, p], k) => <li key={t}><b>{k + 1}</b><h3>{t}</h3><p>{p}</p></li>)}</ol>
      </div></section>
      <section className="sec" aria-labelledby="exT"><div className="wrap">
        <div className="sec-head"><p className="eyebrow">In action</p><h2 id="exT">Our counters at past events</h2></div>
        <ul className="gallery">{EVENTS.map(([img, alt]) => <li key={img}><img src={`/assets/img/${img}.webp`} alt={alt} width="538" height="410" loading="lazy" /></li>)}</ul>
        <p className="sec-more"><Button onClick={() => setOpen(true)} trailing={Icon.arrow}>Check availability</Button></p>
      </div></section>
      <EnquiryModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
