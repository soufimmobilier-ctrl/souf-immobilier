import React, { useEffect, useState } from 'react';
import { supabase, fmt, KIND, UNIT, DIST, HEATER, NEAR, resized, useSession } from './lib.js';

// Photos are shown whole; a tap opens them full screen
export function Photos({ photos }) {
  const [open, setOpen] = useState(null);
  return <>
    <div className="strip" dir="ltr">
      {photos.map((p, i) => <img key={p} src={resized(p)} alt={`صورة ${i + 1}`} loading="lazy" onClick={() => setOpen(i)} />)}
    </div>
    <p className="hint">{photos.length} صورة · المس الصورة لتكبيرها{photos.length > 1 ? ' واسحب لرؤية الباقي' : ''}</p>
    {open !== null && <div className="viewer">
      <button className="btn dark" onClick={() => setOpen(null)}>✕ إغلاق</button>
      <div className="strip big" dir="ltr" ref={el => { if (el && !el.dataset.ready) { el.dataset.ready = '1'; el.scrollLeft = open * el.clientWidth; } }}>
        {photos.map((p, i) => <img key={p} src={resized(p, 1280)} alt={`صورة ${i + 1}`} />)}
      </div>
    </div>}
  </>;
}

function Card({ l, onOpen }) {
  return <article className="card" onClick={() => onOpen(l)}>
    <img src={resized(l.photos[0], 400)} alt="" loading="lazy" />
    <div className="info">
      <b className="price">{fmt(l.public_price)} دج / {UNIT[l.kind]}</b>
      <div className="title">{l.commune} - {l.district}</div>
      <div className="chips">
        <span className={l.kind}>{KIND[l.kind]}</span>
        <span>{l.rooms} غرف</span>
        <span>{l.property_type === 'ground' ? 'أرضي' : `الطابق ${l.floor}`}</span>
      </div>
    </div>
  </article>;
}

export default function Listings({ filters, onOpen, version }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    supabase.from('public_listings').select('*').order('created_at', { ascending: false }).limit(100)
      .then(({ data, error }) => { if (error) setError(error.message); else setList(data); });
  }, [version]);

  const shown = (list || []).filter(l =>
    (!filters.kind || l.kind === filters.kind) &&
    (!filters.commune || l.commune === filters.commune) &&
    (!filters.max || l.public_price <= Number(filters.max)));

  return <section className="results">
    {error && <p>خطأ: {error}</p>}
    {!error && !list && <p>جاري التحميل...</p>}
    {list && <p className="count">{shown.length} إعلان</p>}
    {list && shown.length === 0 && <p>لا توجد إعلانات مطابقة.</p>}
    <div className="grid">{shown.map(l => <Card key={l.id} l={l} onOpen={onOpen} />)}</div>
  </section>;
}

export function Detail({ l, onClose, onLogin }) {
  const session = useSession();
  const furnished = l.kind === 'furnished';
  const months = [1, 3, 6, 12].filter(m => m >= (l.min_months || 1));
  const [qty, setQty] = useState(furnished ? 1 : months[0]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const total = l.public_price * (Number(qty) || 0);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from('requests').insert({ listing_id: l.id, full_name: name.trim(), phone: phone.trim(), quantity: Number(qty) });
    if (error) setMessage(`خطأ: ${error.message}`);
    else setSent(true);
    setBusy(false);
  }

  const rows = [
    ['نوع الكراء', KIND[l.kind]],
    ['البلدية', l.commune],
    ['الحي', l.district],
    ['السكن', l.property_type === 'ground' ? 'طابق أرضي (دار)' : `في عمارة - الطابق ${l.floor} - ${l.apartments_count} شقق - ${l.private_entrance ? 'مدخل مستقل (دروج خاص)' : 'مدخل جماعي'}`],
    ['عدد الغرف', l.rooms],
    ...(furnished ? [['الثلاجات', l.fridges], ['المكيفات', l.air_conditioners]] : []),
    ['تسخين الماء', HEATER[l.water_heater]],
    ['خزان الماء', l.water_tank_liters ? `${fmt(l.water_tank_liters)} لتر` : 'لا يوجد'],
    ['مضخة الماء', l.water_pump ? 'متوفرة' : 'غير متوفرة'],
    ['الماء 24 ساعة', l.water_24h ? 'متوفر' : 'غير متوفر'],
    ...NEAR.map(([k, label]) => [label, DIST[l[k]]]),
    ...(l.min_months ? [['التسبيق الأدنى', `${l.min_months} شهر`]] : [])
  ];

  return <div className="page">
    <div className="bar"><button className="btn dark" onClick={onClose}>→ رجوع</button></div>
    <Photos photos={l.photos} />
    <div className="body">
      <b className="price big">{fmt(l.public_price)} دج / {UNIT[l.kind]}</b>
      <h2>{l.commune} - {l.district}</h2>
      <table><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
      {l.description && <p>{l.description}</p>}
      <div className="box">
        <h3>اطلب هذا السكن</h3>
        {sent ? <p className="ok">تم إرسال طلبك. سنتصل بك قريبا، وبعد الموافقة تظهر لك معلومات صاحب السكن في "حسابي ← طلباتي".</p>
          : session === null ? <button className="btn" onClick={onLogin}>سجل الدخول لإرسال الطلب</button>
          : session ? <form onSubmit={send}>
            <input placeholder="الاسم واللقب" required value={name} onChange={e => setName(e.target.value)} />
            <input dir="ltr" type="tel" placeholder="رقم الهاتف" required value={phone} onChange={e => setPhone(e.target.value)} />
            {furnished
              ? <label>عدد الليالي<input type="number" min="1" max="365" required value={qty} onChange={e => setQty(e.target.value)} /></label>
              : <label>مدة التسبيق<select value={qty} onChange={e => setQty(e.target.value)}>{months.map(m => <option key={m} value={m}>{m === 12 ? 'سنة' : `${m} أشهر`}</option>)}</select></label>}
            <p>المبلغ الإجمالي: <b>{fmt(total)} دج</b></p>
            <button className="btn" disabled={busy}>{busy ? '...' : 'إرسال الطلب'}</button>
          </form> : <p>جاري التحميل...</p>}
        {message && <p role="status">{message}</p>}
      </div>
    </div>
  </div>;
}
