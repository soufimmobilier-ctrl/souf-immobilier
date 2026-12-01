import React, { useEffect, useState } from 'react';
import { supabase } from './Account.jsx';

const distance = { very_close: 'très proche', medium: 'moyenne', far: 'loin' };
const heater = { chauffe_eau: 'Chauffe-eau', chauffe_bain: 'Chauffe-bain', none: 'Sans eau chaude' };
const nearby = [['near_transport','Transport'],['near_school','Écoles'],['near_mosque','Mosquée'],['near_grocery','Alimentation'],['near_clothes','Vêtements'],['near_fastfood','Fast-food']];

// Cloudinary serves a size and format adapted to the device
const resized = (url, width = 700) => url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);

const card = { background: '#fff', color: '#172235', borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 24px #0004' };
const action = { border: 0, borderRadius: 10, padding: '12px 16px', fontSize: 16, fontWeight: 700, color: '#fff', cursor: 'pointer' };

function Card({ l, price, children }) {
  const unit = l.kind === 'furnished' ? 'nuit' : 'mois';
  return <article style={card}>
    <Photos photos={l.photos} />
    <div style={{ padding: 14 }}>
      <b style={{ fontSize: 20, color: '#d97300' }}>{price} DA / {unit}</b>
      <p><b>{l.commune}</b> · {l.district}<br />{l.kind === 'furnished' ? 'Meublé' : 'Non meublé'} · {l.rooms} pièce(s)</p>
      <details>
        <summary>Tous les détails</summary>
        <ul style={{ paddingLeft: 18 }}>
          <li>{l.property_type === 'ground' ? 'Rez-de-chaussée' : `Immeuble, étage ${l.floor}, ${l.apartments_count} appartement(s), ${l.private_entrance ? 'escalier indépendant' : 'entrée collective'}`}</li>
          {l.kind === 'furnished' && <li>{l.fridges} réfrigérateur(s), {l.air_conditioners} climatiseur(s)</li>}
          <li>{heater[l.water_heater]}</li>
          <li>{l.water_tank_liters ? `Réservoir ${l.water_tank_liters} L` : 'Sans réservoir'}, {l.water_pump ? 'avec pompe' : 'sans pompe'}</li>
          <li>Eau 24h/24 : {l.water_24h ? 'oui' : 'non'}</li>
          {nearby.map(([k, label]) => <li key={k}>{label} : {distance[l[k]]}</li>)}
          {l.min_months && <li>Avance minimale : {l.min_months} mois</li>}
        </ul>
        {l.description && <p>{l.description}</p>}
      </details>
      {children}
    </div>
  </article>;
}

const strip = { display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory' };
const slide = { flex: '0 0 100%', scrollSnapAlign: 'start', objectFit: 'contain' };

// Photos shown whole; a tap opens them full screen
function Photos({ photos }) {
  const [open, setOpen] = useState(null);
  return <>
    <div style={{ ...strip, background: '#111' }}>
      {photos.map((p, i) => <img key={p} src={resized(p)} alt={`Photo ${i + 1}`} loading="lazy" onClick={() => setOpen(i)} style={{ ...slide, width: '100%', height: 260, cursor: 'pointer' }} />)}
    </div>
    <p style={{ margin: '6px 14px 0', fontSize: 13, color: '#667' }}>{photos.length} photo(s) · touchez pour agrandir{photos.length > 1 ? ', glissez pour voir les autres' : ''}</p>
    {open !== null && <div style={{ position: 'fixed', inset: 0, zIndex: 30, background: '#000', display: 'flex', flexDirection: 'column' }}>
      <button style={{ ...action, background: '#333', margin: 12 }} onClick={() => setOpen(null)}>✕ Fermer</button>
      <div style={{ ...strip, flex: 1, minHeight: 0 }} ref={el => { if (el && !el.dataset.ready) { el.dataset.ready = '1'; el.scrollLeft = open * el.clientWidth; } }}>
        {photos.map((p, i) => <img key={p} src={resized(p, 1280)} alt={`Photo ${i + 1} en grand`} style={{ ...slide, width: '100%', height: '100%' }} />)}
      </div>
    </div>}
  </>;
}

const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(270px,1fr))', gap: 16 };

export default function Listings({ version }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    supabase.from('public_listings').select('*').order('created_at', { ascending: false }).limit(60)
      .then(({ data, error }) => { if (error) setError(error.message); else setList(data); });
  }, [version]);

  return <section style={{ width: 'min(1160px,91%)', margin: '24px auto' }}>
    <h2>Annonces disponibles</h2>
    {error && <p>Erreur : {error}</p>}
    {!error && !list && <p>Chargement...</p>}
    {list?.length === 0 && <p>Aucune annonce publiée pour le moment.</p>}
    <div style={grid}>{list?.map(l => <Card key={l.id} l={l} price={l.public_price} />)}</div>
  </section>;
}

export function AdminPanel({ onClose }) {
  const [list, setList] = useState(null);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('pending');

  async function load() {
    setList(null);
    const { data, error } = await supabase.from('listings').select('*, listing_private(*)')
      .eq('status', status).order('created_at', { ascending: false });
    if (error) setMessage(error.message);
    setList(data || []);
  }
  useEffect(() => { load(); }, [status]);

  async function decide(id, next) {
    setMessage('');
    const { error } = await supabase.from('listings').update({ status: next }).eq('id', id).select('id').single();
    if (error) setMessage(error.message);
    else load();
  }

  return <div style={{ position: 'fixed', inset: 0, zIndex: 10, background: '#eef0f4', color: '#172235', overflowY: 'auto', padding: 16 }}>
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <button style={{ ...action, width: '100%', background: '#34465d' }} onClick={onClose}>Fermer</button>
      <h3>Gestion des annonces</h3>
      <select style={{ width: '100%', padding: 11, fontSize: 16, marginBottom: 14 }} value={status} onChange={e => setStatus(e.target.value)}>
        <option value="pending">En attente</option>
        <option value="published">Publiées</option>
        <option value="rejected">Refusées</option>
      </select>
      {message && <p role="status">Erreur : {message}</p>}
      {!list && <p>Chargement...</p>}
      {list?.length === 0 && <p>Aucune annonce.</p>}
      <div style={{ display: 'grid', gap: 16 }}>
        {list?.map(l => {
          const owner = [].concat(l.listing_private || [])[0];
          return <Card key={l.id} l={l} price={l.public_price}>
            <p>Prix propriétaire : {l.owner_price} DA · Commission {l.commission_mode === 'add' ? 'ajoutée' : 'retirée'}</p>
            {owner && <p>{owner.first_name} {owner.last_name} · <a href={`tel:${owner.phone}`}>{owner.phone}</a><br />
              <a href={`https://www.google.com/maps?q=${owner.lat},${owner.lng}`} target="_blank" rel="noreferrer">Voir sur Google Maps</a></p>}
            <div style={{ display: 'flex', gap: 10 }}>
              {status !== 'published' && <button style={{ ...action, background: '#238a4c' }} onClick={() => decide(l.id, 'published')}>Publier</button>}
              {status !== 'rejected' && <button style={{ ...action, background: '#b3392f' }} onClick={() => decide(l.id, 'rejected')}>{status === 'published' ? 'Retirer' : 'Refuser'}</button>}
            </div>
          </Card>;
        })}
      </div>
    </div>
  </div>;
}
