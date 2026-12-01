import React, { useEffect, useState } from 'react';
import { supabase, fmt, KIND, UNIT, STATUS } from './lib.js';
import { Photos } from './Listings.jsx';

function AdminListings() {
  const [list, setList] = useState(null);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('pending');

  async function load() {
    setList(null);
    const { data, error } = await supabase.from('listings').select('*, listing_private(*)').eq('status', status).order('created_at', { ascending: false });
    if (error) setMessage(error.message);
    setList(data || []);
  }
  useEffect(() => { load(); }, [status]);

  async function decide(id, next) {
    setMessage('');
    const { error } = await supabase.from('listings').update({ status: next }).eq('id', id).select('id').single();
    if (error) setMessage(error.message); else load();
  }

  return <>
    <select value={status} onChange={e => setStatus(e.target.value)}>
      <option value="pending">في الانتظار</option>
      <option value="published">منشورة</option>
      <option value="rejected">مرفوضة</option>
    </select>
    {message && <p role="status">خطأ: {message}</p>}
    {!list && <p>جاري التحميل...</p>}
    {list?.length === 0 && <p>لا توجد إعلانات.</p>}
    {list?.map(l => {
      const o = [].concat(l.listing_private || [])[0];
      return <div className="box" key={l.id}>
        <Photos photos={l.photos} />
        <b>{l.commune} - {l.district}</b> · {KIND[l.kind]}
        <div>سعر المالك: {fmt(l.owner_price)} دج · السعر المعروض: {fmt(l.public_price)} دج / {UNIT[l.kind]}</div>
        <div>العمولة {l.commission_mode === 'add' ? 'تضاف على سعر المالك' : 'تخصم من سعر المالك'}</div>
        {o && <div>{o.first_name} {o.last_name} · <a dir="ltr" href={`tel:${o.phone}`}>{o.phone}</a> · <a href={`https://www.google.com/maps?q=${o.lat},${o.lng}`} target="_blank" rel="noreferrer">الموقع</a></div>}
        <div className="row">
          {status !== 'published' && <button className="btn green" onClick={() => decide(l.id, 'published')}>نشر</button>}
          {status !== 'rejected' && <button className="btn red" onClick={() => decide(l.id, 'rejected')}>{status === 'published' ? 'إزالة' : 'رفض'}</button>}
        </div>
      </div>;
    })}
  </>;
}

function AdminRequests() {
  const [rows, setRows] = useState(null);
  const [message, setMessage] = useState('');

  async function load() {
    setRows(null);
    const { data, error } = await supabase.from('requests').select('*, listings(commune,district,kind)').order('created_at', { ascending: false });
    if (error) setMessage(error.message);
    const out = await Promise.all((data || []).map(async r => ({ ...r, d: (await supabase.rpc('request_details', { p_request: r.id })).data?.[0] })));
    setRows(out);
  }
  useEffect(() => { load(); }, []);

  async function decide(id, next) {
    setMessage('');
    const { error } = await supabase.rpc('decide_request', { p_request: id, p_status: next });
    if (error) setMessage(error.message); else load();
  }

  return <>
    {message && <p role="status">خطأ: {message}</p>}
    {!rows && <p>جاري التحميل...</p>}
    {rows?.length === 0 && <p>لا توجد طلبات.</p>}
    {rows?.map(r => <div className="box" key={r.id}>
      <b>{r.listings?.commune} - {r.listings?.district}</b> · {STATUS[r.status]}
      <div>الطالب: {r.full_name} · <a dir="ltr" href={`tel:${r.phone}`}>{r.phone}</a></div>
      <div>{r.quantity} {r.listings?.kind === 'furnished' ? 'ليلة' : 'شهر'} · المبلغ: {fmt(r.total)} دج</div>
      {r.d && <div>للمالك: {fmt(r.d.owner_amount)} دج · حقك: {fmt(r.d.broker_amount)} دج<br />صاحب السكن: {r.d.first_name} {r.d.last_name} · <a dir="ltr" href={`tel:${r.d.phone}`}>{r.d.phone}</a></div>}
      <div className="row">
        {r.status !== 'approved' && <button className="btn green" onClick={() => decide(r.id, 'approved')}>قبول</button>}
        {r.status !== 'rejected' && <button className="btn red" onClick={() => decide(r.id, 'rejected')}>رفض</button>}
      </div>
    </div>)}
  </>;
}

export default function Admin({ onClose }) {
  const [tab, setTab] = useState('requests');
  return <div className="page gray">
    <div className="bar"><button className="btn dark" onClick={onClose}>→ إغلاق</button></div>
    <div className="body">
      <h2>لوحة الإدارة</h2>
      <div className="tabs">
        <button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>الطلبات</button>
        <button className={tab === 'listings' ? 'on' : ''} onClick={() => setTab('listings')}>الإعلانات</button>
      </div>
      {tab === 'requests' ? <AdminRequests /> : <AdminListings />}
    </div>
  </div>;
}
