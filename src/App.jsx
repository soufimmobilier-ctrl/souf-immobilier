import React, { useState } from 'react';
import Account from './Account.jsx';
import AddListing from './AddListing.jsx';
import Admin from './Admin.jsx';
import Listings, { Detail } from './Listings.jsx';
import { COMMUNES } from './lib.js';

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Search = () => <svg {...svg}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>;
const User = () => <svg {...svg}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>;
const Plus = () => <svg {...svg} strokeWidth="2.6"><path d="M12 5v14M5 12h14" /></svg>;

export default function App() {
  const [view, setView] = useState('home');
  const [filters, setFilters] = useState({ kind: '', commune: '', max: '' });
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);
  const set = patch => setFilters(f => ({ ...f, ...patch }));
  const close = () => { setModal(null); setVersion(v => v + 1); };

  return <>
    {view === 'home' ? <section className="hero">
      <div className="hero-top">
        <b className="brand">عقارات <span>سوف</span></b>
        <button className="glass" onClick={() => setModal('account')}>حسابي</button>
      </div>
      <div className="hero-text">
        <h1>اعثر على شقتك<br /><span>في الوادي</span></h1>
        <p>تصفّح الشقق المجهزة وغير المجهزة للكراء، أو أضف إعلان شقتك بخطوات بسيطة وواضحة.</p>
        <button className="pill white" onClick={() => setView('list')}>تصفّح الشقق</button>
        <button className="pill line" onClick={() => setModal('add')}>+ أضف شقتك</button>
      </div>
    </section> : <>
      <header className="top"><b className="brand">عقارات <span>سوف</span></b></header>
      <main>
        <h2 className="head">شقق للكراء في ولاية الوادي</h2>
        <div className="filters">
          <div className="tabs">
            {[['', 'الكل'], ['furnished', 'مجهزة'], ['unfurnished', 'غير مجهزة']].map(([v, t]) =>
              <button key={v} className={filters.kind === v ? 'on' : ''} onClick={() => set({ kind: v })}>{t}</button>)}
          </div>
          <select value={filters.commune} onChange={e => set({ commune: e.target.value })}>
            <option value="">كل البلديات</option>
            {COMMUNES.map(c => <option key={c}>{c}</option>)}
          </select>
          <input type="number" min="0" placeholder="أقصى سعر (دج)" value={filters.max} onChange={e => set({ max: e.target.value })} />
        </div>
        <Listings filters={filters} onOpen={setSelected} version={version} />
      </main>
    </>}

    <nav className="nav">
      <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><Search />الشقق</button>
      <button className="add" onClick={() => setModal('add')}><span><Plus /></span>أضف</button>
      <button onClick={() => setModal('account')}><User />حسابي</button>
    </nav>

    {selected && <Detail l={selected} onClose={() => setSelected(null)} onLogin={() => setModal('account')} />}
    {modal === 'account' && <Account onClose={close} onAdmin={() => setModal('admin')} />}
    {modal === 'add' && <AddListing onClose={close} onLogin={() => setModal('account')} />}
    {modal === 'admin' && <Admin onClose={close} />}
  </>;
}
