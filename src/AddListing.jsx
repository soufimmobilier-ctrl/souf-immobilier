import React, { useState } from 'react';
import { supabase, COMMUNES, NEAR, UNIT, useSession } from './lib.js';

const CLOUD = 'uo5vxtre';
const PRESET = 'souf_immobilier';
const MAX_PHOTOS = 6;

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
    return await new Promise((ok, ko) => canvas.toBlob(b => b ? ok(b) : ko(new Error('صورة غير صالحة')), 'image/jpeg', 0.72));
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
  if (!res.ok) throw new Error(`الصورة: ${data.error?.message || res.status}`);
  return data.secure_url;
}

const Text = ({ label, ...p }) => <label>{label}<input {...p} /></label>;
const Choice = ({ label, options, ...p }) => <label>{label}<select {...p}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
const yesNo = [['true', 'نعم'], ['false', 'لا']];
const dist = [['very_close', 'قريب جدا'], ['medium', 'مسافة متوسطة'], ['far', 'بعيد']];

export default function AddListing({ onClose, onLogin }) {
  const session = useSession();
  const [kind, setKind] = useState('furnished');
  const [type, setType] = useState('ground');
  const [price, setPrice] = useState('');
  const [mode, setMode] = useState('add');
  const [position, setPosition] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const furnished = kind === 'furnished';
  const fee = furnished ? 500 : 1000;
  const unit = UNIT[kind];

  function locate() {
    setMessage('جاري تحديد الموقع...');
    if (!navigator.geolocation) return setMessage('الموقع غير متاح في هذا الجهاز.');
    navigator.geolocation.getCurrentPosition(
      p => { setPosition({ lat: p.coords.latitude, lng: p.coords.longitude }); setMessage(''); },
      () => setMessage('تم رفض الموقع. اسمح للمتصفح بالوصول للموقع ثم أعد المحاولة.'),
      { enableHighAccuracy: true, timeout: 20000 }
    );
  }

  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!position) return setMessage('أضف موقع السكن (وأنت في عين المكان).');
    if (!photos.length) return setMessage('أضف صورة واحدة على الأقل.');
    const num = v => v === undefined || v === '' ? null : Number(v);
    const bool = v => v === undefined ? null : v === 'true';
    setBusy(true);
    try {
      const urls = [];
      for (const [i, file] of photos.entries()) {
        setMessage(`رفع الصورة ${i + 1} من ${photos.length}...`);
        urls.push(await upload(file));
      }
      setMessage('جاري الحفظ...');
      const { data, error } = await supabase.from('listings').insert({
        kind, property_type: type, commune: f.commune, district: f.district.trim(),
        floor: num(f.floor), apartments_count: num(f.apartments_count), private_entrance: bool(f.private_entrance),
        rooms: num(f.rooms), fridges: furnished ? num(f.fridges) : 0, air_conditioners: furnished ? num(f.air_conditioners) : 0,
        water_heater: f.water_heater, water_tank_liters: num(f.water_tank_liters),
        water_pump: bool(f.water_pump), water_24h: bool(f.water_24h),
        ...Object.fromEntries(NEAR.map(([n]) => [n, f[n]])),
        description: f.description.trim(), photos: urls,
        owner_price: Number(price), commission_mode: mode,
        min_months: furnished ? null : Number(f.min_months)
      }).select('id').single();
      if (error) throw error;
      const { error: privateError } = await supabase.from('listing_private').insert({
        listing_id: data.id, first_name: f.first_name.trim(), last_name: f.last_name.trim(), phone: f.phone.trim(), ...position
      });
      if (privateError) {
        await supabase.from('listings').delete().eq('id', data.id);
        throw privateError;
      }
      setDone(true);
      setMessage('');
    } catch (err) {
      setMessage(`خطأ: ${err.message}`);
    }
    setBusy(false);
  }

  return <div className="page">
    <div className="bar"><button className="btn dark" onClick={onClose}>→ إغلاق</button></div>
    <div className="body">
      <h2>أضف إعلانك</h2>
      {session === null && <><p>سجل الدخول أولا لإضافة إعلان.</p><button className="btn" onClick={onLogin}>تسجيل الدخول</button></>}
      {done && <p className="ok"><b>تم إرسال الإعلان.</b> سيظهر بعد مراجعته من طرف الإدارة.</p>}
      {session && !done && <form onSubmit={submit}>
        <Choice label="نوع الكراء" value={kind} onChange={e => setKind(e.target.value)} options={[['furnished', 'مجهزة (بالليلة)'], ['unfurnished', 'غير مجهزة (بالشهر)']]} />
        <Choice label="البلدية" name="commune" options={COMMUNES.map(c => [c, c])} />
        <Text label="الحي" name="district" required />
        <Choice label="السكن" value={type} onChange={e => setType(e.target.value)} options={[['ground', 'طابق أرضي (دار)'], ['building', 'في عمارة']]} />
        {type === 'building' && <>
          <Text label="الطابق" name="floor" type="number" min="0" required />
          <Text label="عدد الشقق في العمارة" name="apartments_count" type="number" min="1" required />
          <Choice label="المدخل" name="private_entrance" options={[['false', 'مدخل جماعي'], ['true', 'دروج مستقل خاص']]} />
        </>}
        <Text label="عدد الغرف" name="rooms" type="number" min="1" required />
        {furnished && <>
          <Text label="عدد الثلاجات" name="fridges" type="number" min="0" defaultValue="1" required />
          <Text label="عدد المكيفات" name="air_conditioners" type="number" min="0" defaultValue="1" required />
        </>}
        <Choice label="تسخين الماء" name="water_heater" options={[['chauffe_eau', 'كيمينيس (سخان كهربائي بخزان معلق)'], ['chauffe_bain', 'شوفو'], ['none', 'لا يوجد']]} />
        <Text label="حجم خزان الماء باللتر (اتركه فارغا إذا لا يوجد)" name="water_tank_liters" type="number" min="0" />
        <Choice label="مضخة الماء" name="water_pump" options={yesNo} />
        <Choice label="الماء متوفر 24 ساعة" name="water_24h" options={yesNo} />
        <h4>القرب من</h4>
        {NEAR.map(([n, label]) => <Choice key={n} label={label} name={n} options={dist} />)}
        <label>وصف إضافي<textarea name="description" rows="3" /></label>

        <h4>السعر</h4>
        <Text label={`سعرك في ${unit} (دج)`} type="number" min="1001" required value={price} onChange={e => setPrice(e.target.value)} />
        <Choice label={`عمولة الموقع: ${fee} دج في ${unit}`} value={mode} onChange={e => setMode(e.target.value)} options={[['add', 'تضاف على سعري'], ['deduct', 'تخصم من سعري']]} />
        {price > 1000 && <p>الزبون يدفع <b>{Number(price) + (mode === 'add' ? fee : 0)} دج</b>، وأنت تتحصل على <b>{Number(price) - (mode === 'deduct' ? fee : 0)} دج</b> في {unit}.</p>}
        {!furnished && <Choice label="أقل تسبيق" name="min_months" options={[['1', 'شهر'], ['3', '3 أشهر'], ['6', '6 أشهر'], ['12', 'سنة']]} />}

        <h4>صاحب السكن (لا يظهر للزبائن)</h4>
        <Text label="الاسم" name="first_name" required />
        <Text label="اللقب" name="last_name" required />
        <Text label="رقم الهاتف" name="phone" type="tel" dir="ltr" required />
        <button type="button" className="btn light" onClick={locate}>{position ? '✓ تم حفظ الموقع (تحديث)' : '📍 إضافة موقع السكن (وأنت في عين المكان)'}</button>
        {position && <p><a href={`https://www.google.com/maps?q=${position.lat},${position.lng}`} target="_blank" rel="noreferrer">تأكد من الموقع على خرائط قوقل</a></p>}

        <label>الصور ({MAX_PHOTOS} كحد أقصى)<input type="file" accept="image/*" multiple onChange={e => setPhotos([...e.target.files].slice(0, MAX_PHOTOS))} /></label>
        <p>{photos.length} صورة مختارة</p>
        <button className="btn" disabled={busy}>{busy ? 'جاري الإرسال...' : 'إرسال الإعلان'}</button>
      </form>}
      {message && <p role="status">{message}</p>}
    </div>
  </div>;
}
