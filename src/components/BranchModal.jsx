import { useMemo, useState } from 'react';
import { useShop } from '../lib/shop.jsx';
import { fmtTime } from '../lib/api.js';
import { Icon } from './Icons.jsx';
import { IconButton, List, ListItem, TextField } from './m3/index.jsx';
import { useSheet } from '../lib/useSheet.js';

function Chooser({ ask, onDone }) {
  const { stores, chooseStore } = useShop();
  const [q, setQ] = useState('');
  const { ref, closing, close } = useSheet(onDone);
  const list = useMemo(() => stores.filter((s) => (s.name + ' ' + s.area + ' ' + s.address).toLowerCase().includes(q.trim().toLowerCase())), [stores, q]);
  const pick = (s) => { chooseStore(s.id); close(() => ask.cb && ask.cb(s.id)); };
  return (
    <div className={'sheet-ov' + (closing ? ' closing' : '')} role="dialog" aria-modal="true" aria-labelledby="brT" ref={ref}>
      <div className="sheet-bg" onClick={() => close()} />
      <div className="sheet sheet-br">
        <span className="sheet-grip" aria-hidden="true" />
        <IconButton className="sheet-x" label="Close" onClick={() => close()}>{Icon.close}</IconButton>
        <div className="sheet-head"><p className="eyebrow">Step 1 of 2</p><h2 id="brT">Which Das Khaman are you collecting from?</h2><p>Menus and opening hours differ by branch, so pick yours first.</p></div>
        <div className="sheet-search"><TextField type="search" label="Search area, e.g. Bopal" aria-label="Search branches" value={q} onChange={setQ} has-leading-icon><span slot="leading-icon" aria-hidden="true">{Icon.search}</span></TextField></div>
        <div className="sheet-body">
          <List className="brs" aria-label="Branches">
            {list.map((s) => {
              const off = !s.acceptingOrders;
              return (
                <ListItem key={s.id} type="button" disabled={off} onClick={() => pick(s)}>
                  <span slot="start" className="br-pin">{Icon.pin}</span>
                  <span className="br-t"><b>{s.name}</b><small>{s.area}</small></span>
                  <span slot="end" className={'br-st' + (s.openNow ? ' open' : '')}>{off ? 'Not taking orders' : s.openNow ? 'Open · till ' + fmtTime(s.today.close) : 'Closed now'}</span>
                </ListItem>);
            })}
            {!list.length && <p className="br-none">No branch matches that search.</p>}
          </List>
        </div>
      </div>
    </div>
  );
}

// Asks the visitor to choose a branch, then runs the action they were trying to do (e.g. order a dish).
export default function BranchModal() {
  const { ask, setAsk } = useShop();
  if (!ask) return null;
  return <Chooser ask={ask} onDone={() => setAsk(null)} />;
}
