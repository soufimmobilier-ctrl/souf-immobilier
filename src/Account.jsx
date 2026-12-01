import React, { useEffect, useState } from 'react';
import { supabase, fmt, STATUS, useSession, useRole } from './lib.js';

const ROLES = { admin: 'مدير', agent: 'موظف', user: 'مستخدم' };

function MyRequests() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('requests').select('*').order('created_at', { ascending: false });
      const list = data || [];
      const ids = list.map(r => r.listing_id);
      const { data: ls } = ids.length ? await supabase.from('public_listings').select('id,commune,district').in('id', ids) : { data: [] };
      const out = await Promise.all(list.map(async r => {
        const l = (ls || []).find(x => x.id === r.listing_id);
        let d = null;
        if (r.status === 'approved') d = (await supabase.rpc('request_details', { p_request: r.id })).data?.[0];
        return { ...r, l, d };
      }));
      setRows(out);
    })();
  }, []);
  if (!rows) return <p>جاري التحميل...</p>;
  if (!rows.length) return <p>ليس لديك طلبات.</p>;
  return rows.map(r => <div className="box" key={r.id}>
    <b>{r.l ? `${r.l.commune} - ${r.l.district}` : 'إعلان'}</b>
    <div>المبلغ: {fmt(r.total)} دج · الحالة: <b>{STATUS[r.status]}</b></div>
    {r.d && <div className="ok">
      <div>صاحب السكن: <b>{r.d.first_name} {r.d.last_name}</b></div>
      <div>الهاتف: <a dir="ltr" href={`tel:${r.d.phone}`}>{r.d.phone}</a></div>
      {r.d.lat && <div><a href={`https://www.google.com/maps?q=${r.d.lat},${r.d.lng}`} target="_blank" rel="noreferrer">الموقع على خرائط قوقل</a></div>}
      <div>حق المالك: {fmt(r.d.owner_amount)} دج · حق الوسيط: {fmt(r.d.broker_amount)} دج</div>
    </div>}
  </div>);
}

export default function Account({ onClose, onAdmin }) {
  const session = useSession();
  const role = useRole(session);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRequests, setShowRequests] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const creds = { email: email.trim(), password };
    const { data, error } = mode === 'login'
      ? await supabase.auth.signInWithPassword(creds)
      : await supabase.auth.signUp(creds);
    if (error) setMessage(`خطأ: ${error.message}`);
    else if (mode === 'signup' && !data.session) setMessage('تم إنشاء الحساب. افتح بريدك الإلكتروني واضغط على رابط التأكيد ثم سجل الدخول.');
    else setPassword('');
    setBusy(false);
  }

  return <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="modal">
      <h3>حسابي</h3>
      {session ? <>
        <p dir="ltr" style={{ textAlign: 'right' }}>{session.user.email}</p>
        <p>الصفة: <b>{ROLES[role] || '...'}</b></p>
        {role === 'admin' && <button className="btn dark" onClick={onAdmin}>لوحة الإدارة</button>}
        <button className="btn light" onClick={() => setShowRequests(v => !v)}>طلباتي</button>
        {showRequests && <MyRequests />}
        <button className="btn light" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</button>
      </> : <form onSubmit={submit}>
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>دخول</button>
          <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>حساب جديد</button>
        </div>
        <input dir="ltr" type="email" placeholder="البريد الإلكتروني" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <input dir="ltr" type="password" placeholder="كلمة السر (6 أحرف على الأقل)" minLength="6" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={password} onChange={e => setPassword(e.target.value)} />
        <button className="btn" disabled={busy}>{busy ? '...' : mode === 'login' ? 'دخول' : 'إنشاء الحساب'}</button>
      </form>}
      {message && <p role="status">{message}</p>}
      <button className="btn light" onClick={onClose}>إغلاق</button>
    </div>
  </div>;
}
