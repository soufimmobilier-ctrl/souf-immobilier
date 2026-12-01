import React, { useEffect, useState } from 'react';
import { supabase } from './Account.jsx';

const CLOUD = 'uo5vxtre';
const PRESET = 'souf_immobilier';
const MAX_PHOTOS = 6;

const communes = ['El Oued','Bayadha','Robbah','Nakhla','Oued El Alenda','Guemar','Taghzout','Ourmas','Kouinine','Reguiba','Hamraia','Debila','Hassani Abdelkrim','Hassi Khalifa','Trifaoui','Magrane','Sidi Aoun','Taleb Larbi','Douar El Ma','Ben Guecha','El Ogla','Mih Ouansa'];
const nearby = [['near_transport','Transport'],['near_school','Écoles'],['near_mosque','Mosquée'],['near_grocery','Alimentation'],['near_clothes','Vêtements'],['near_fastfood','Fast-food']];

// Resize and compress on the phone (this also removes the GPS data inside photos)
async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio = Math.min(1, 1280 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * ratio);
    canvas.height = Math.round(img.height * ratio);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((ok, ko) => canvas.toBlob(b => b ? ok(b) : ko(new Error('Photo illisible')), 'image/jpeg', 0.72));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function upload(file) {
  const body = new FormData();
  body.append('file', await compress(file), 'photo.jpg');
  body.append('upload_preset', PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: 'POST', body });
  const data = await res.json();
  if (!res.ok) throw new Error(`Photo : ${data.error?.message || res.status}`);
  return data.secure_url;
}

const field = { display: 'block', width: '100%', margin: '4px 0 12px', padding: 11, fontSize: 16, borderRadius: 10, border: '1px solid #ccd', background: '#fff', color: '#172235' };
const button = { ...field, border: 0, background: '#ff9418', color: '#fff', fontWeight: 700 };

function Text({ label, name, ...props }) {
  return <label>{label}<input style={field} name={name} {...props} /></label>;
}
function Choice({ label, name, options, ...props }) {
  return <label>{label}<select style={field} name={name} {...props}>
    {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
  </select></label>;
}
const yesNo = [['true','Oui'],['false','Non']];

export default function AddListing({ onClose, onLogin }) {
  const [userId, setUserId] = useState(undefined);
  const [kind, setKind] = useState('furnished');
  const [type, setType] = useState('ground');
  const [price, setPrice] = useState('');
  const [mode, setMode] = useState('add');
  const [position, setPosition] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id || null));
  }, []);

  const furnished = kind === 'furnished';
  const fee = furnished ? 500 : 1000;
  const unit = furnished ? 'nuit' : 'mois';

  function locate() {
    setMessage('Recherche de la position...');
    if (!navigator.geolocation) return setMessage('Position non disponible sur cet appareil.');
    navigator.geolocation.getCurrentPosition(
      p => { setPosition({ lat: p.coords.latitude, lng: p.coords.longitude }); setMessage(''); },
      () => setMessage('Position refusée. Autorisez la localisation puis réessayez.'),
      { enableHighAccuracy: true, timeout: 20000 }
    );
  }

  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!position) return setMessage('Ajoutez la position du logement (sur place).');
    if (!photos.length) return setMessage('Ajoutez au moins une photo.');
    const num = v => v === undefined || v === '' ? null : Number(v);
    const bool = v => v === undefined ? null : v === 'true';
    setBusy(true);
    try {
      const urls = [];
      for (const [i, file] of photos.entries()) {
        setMessage(`Envoi de la photo ${i + 1} / ${photos.length}...`);
        urls.push(await upload(file));
      }
      setMessage('Enregistrement...');
      const listing = {
        kind, property_type: type, commune: f.commune, district: f.district.trim(),
        floor: num(f.floor), apartments_count: num(f.apartments_count), private_entrance: bool(f.private_entrance),
        rooms: num(f.rooms),
        fridges: furnished ? num(f.fridges) : 0,
        air_conditioners: furnished ? num(f.air_conditioners) : 0,
        water_heater: f.water_heater, water_tank_liters: num(f.water_tank_liters),
        water_pump: bool(f.water_pump), water_24h: bool(f.water_24h),
        ...Object.fromEntries(nearby.map(([n]) => [n, f[n]])),
        description: f.description.trim(), photos: urls,
        owner_price: Number(price), commission_mode: mode,
        min_months: furnished ? null : Number(f.min_months)
      };
      const { data, error } = await supabase.from('listings').insert(listing).select('id').single();
      if (error) throw error;
      const { error: privateError } = await supabase.from('listing_private').insert({
        listing_id: data.id, first_name: f.first_name.trim(), last_name: f.last_name.trim(),
        phone: f.phone.trim(), ...position
      });
      if (privateError) {
        await supabase.from('listings').delete().eq('id', data.id);
        throw privateError;
      }
      setDone(true);
      setMessage('');
    } catch (err) {
      setMessage(`Erreur : ${err.message}`);
    }
    setBusy(false);
  }

  const overlay = { position: 'fixed', inset: 0, zIndex: 10, background: '#fff', color: '#172235', overflowY: 'auto', padding: 16 };

  return <div style={overlay}><div style={{ maxWidth: 520, margin: '0 auto' }}>
    <button type="button" style={{ ...field, background: '#eee' }} onClick={onClose}>Fermer</button>
    <h3>Déposer une annonce</h3>
    {userId === null && <><p>Connectez-vous d’abord pour déposer une annonce.</p><button style={button} onClick={onLogin}>Se connecter</button></>}
    {done && <p role="status"><b>Annonce envoyée.</b> Elle sera visible après validation par l’administration.</p>}
    {userId && !done && <form onSubmit={submit}>
      <Choice label="Type de location" value={kind} onChange={e => setKind(e.target.value)} options={[['furnished','Meublé (par nuit)'],['unfurnished','Non meublé (par mois)']]} />
      <Choice label="Commune" name="commune" options={communes.map(c => [c, c])} />
      <Text label="Quartier" name="district" required />
      <Choice label="Logement" value={type} onChange={e => setType(e.target.value)} options={[['ground','Rez-de-chaussée (maison)'],['building','Dans un immeuble']]} />
      {type === 'building' && <>
        <Text label="Étage" name="floor" type="number" min="0" required />
        <Text label="Nombre d’appartements" name="apartments_count" type="number" min="1" required />
        <Choice label="Entrée" name="private_entrance" options={[['false','Entrée collective'],['true','Escalier indépendant']]} />
      </>}
      <Text label="Nombre de pièces" name="rooms" type="number" min="1" required />
      {furnished && <>
        <Text label="Réfrigérateurs" name="fridges" type="number" min="0" defaultValue="1" required />
        <Text label="Climatiseurs" name="air_conditioners" type="number" min="0" defaultValue="1" required />
      </>}
      <Choice label="Eau chaude" name="water_heater" options={[['chauffe_eau','Chauffe-eau'],['chauffe_bain','Chauffe-bain'],['none','Aucun']]} />
      <Text label="Réservoir d’eau en litres (vide si aucun)" name="water_tank_liters" type="number" min="0" />
      <Choice label="Pompe à eau" name="water_pump" options={yesNo} />
      <Choice label="Eau 24h/24" name="water_24h" options={yesNo} />
      <h4>À proximité</h4>
      {nearby.map(([n, label]) => <Choice key={n} label={label} name={n} options={[['very_close','Très proche'],['medium','Distance moyenne'],['far','Loin']]} />)}
      <label>Description<textarea style={field} name="description" rows="3" /></label>

      <h4>Prix</h4>
      <Text label={`Votre prix par ${unit} (DA)`} type="number" min="1001" required value={price} onChange={e => setPrice(e.target.value)} />
      <Choice label={`Commission SOUF : ${fee} DA par ${unit}`} value={mode} onChange={e => setMode(e.target.value)} options={[['add','Ajoutée à mon prix'],['deduct','Retirée de mon prix']]} />
      {price > 1000 && <p>Le client paie <b>{Number(price) + (mode === 'add' ? fee : 0)} DA</b>, vous recevez <b>{Number(price) - (mode === 'deduct' ? fee : 0)} DA</b> par {unit}.</p>}
      {!furnished && <Choice label="Avance minimale" name="min_months" options={[['1','1 mois'],['3','3 mois'],['6','6 mois'],['12','1 an']]} />}

      <h4>Propriétaire (non affiché au public)</h4>
      <Text label="Prénom" name="first_name" required />
      <Text label="Nom" name="last_name" required />
      <Text label="Téléphone" name="phone" type="tel" required />
      <button type="button" style={{ ...field, background: '#eef' }} onClick={locate}>{position ? '✓ Position enregistrée (actualiser)' : '📍 Ajouter ma position (sur place)'}</button>
      {position && <p><a href={`https://www.google.com/maps?q=${position.lat},${position.lng}`} target="_blank" rel="noreferrer">Vérifier sur Google Maps</a></p>}

      <label>Photos ({MAX_PHOTOS} maximum)<input style={field} type="file" accept="image/*" multiple onChange={e => setPhotos([...e.target.files].slice(0, MAX_PHOTOS))} /></label>
      <p>{photos.length} photo(s) choisie(s)</p>
      <button style={button} disabled={busy}>{busy ? 'Envoi...' : 'Envoyer l’annonce'}</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </div></div>;
}
