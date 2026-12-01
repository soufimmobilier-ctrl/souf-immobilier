import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

// Publishable key: safe in the browser, data is protected by RLS
export const supabase = createClient(
  'https://tewouvincxzepmujbafd.supabase.co',
  'sb_publishable_35f7PpD3Wrdpj_ZBeHwG1g_xi4WJBTi'
);

export const fmt = n => Number(n).toLocaleString('en-US').replace(/,/g, '\u00a0');
export const KIND = { furnished: 'مجهزة', unfurnished: 'غير مجهزة' };
export const UNIT = { furnished: 'الليلة', unfurnished: 'الشهر' };
export const DIST = { very_close: 'قريب جدا', medium: 'مسافة متوسطة', far: 'بعيد' };
export const HEATER = { chauffe_eau: 'كيمينيس (سخان كهربائي بخزان معلق)', chauffe_bain: 'شوفو', none: 'لا يوجد' };
export const NEAR = [['near_transport', 'النقل'], ['near_school', 'المدارس'], ['near_mosque', 'المسجد'], ['near_grocery', 'المواد الغذائية'], ['near_clothes', 'محلات الملابس'], ['near_fastfood', 'الفاستفود']];
export const COMMUNES = ['الوادي', 'كوينين', 'البياضة', 'الرباح', 'النخلة', 'وادي العلندة', 'قمار', 'تغزوت', 'أورماس', 'الرقيبة', 'الحمراية', 'الدبيلة', 'حساني عبد الكريم', 'حاسي خليفة', 'الطريفاوي', 'المقرن', 'سيدي عون', 'الطالب العربي', 'دوار الماء', 'بن قشة', 'العقلة', 'ميه ونسة', 'سيدي عمران', 'تندلة'];
export const STATUS = { new: 'في الانتظار', approved: 'مقبول', rejected: 'مرفوض' };

// Cloudinary serves a size and format adapted to the device
export const resized = (url, width = 700) => url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);

export function useSession() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export function useRole(session) {
  const [role, setRole] = useState('');
  const id = session?.user.id;
  useEffect(() => {
    setRole('');
    if (!id) return;
    supabase.from('profiles').select('role').eq('id', id).single().then(({ data }) => setRole(data?.role || 'user'));
  }, [id]);
  return role;
}
