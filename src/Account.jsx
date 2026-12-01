import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

// Publishable key: safe in the browser, data is protected by RLS
export const supabase = createClient(
  'https://tewouvincxzepmujbafd.supabase.co',
  'sb_publishable_35f7PpD3Wrdpj_ZBeHwG1g_xi4WJBTi'
);

const roles = { admin: 'Administrateur', agent: 'Employé', user: 'Utilisateur' };

export default function Account({ onClose, onAdmin }) {
  const [session, setSession] = useState(null);
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    setRole('');
    if (!userId) return;
    supabase.from('profiles').select('role').eq('id', userId).single()
      .then(({ data, error }) => {
        if (error) setMessage(error.message);
        else setRole(data.role);
      });
  }, [userId]);

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setMessage(`Connexion impossible : ${error.message}`);
    else setPassword('');
    setBusy(false);
  }

  const overlay = { position: 'fixed', inset: 0, zIndex: 10, background: '#000a', display: 'grid', placeItems: 'center', padding: 16 };
  const box = { background: '#fff', color: '#172235', borderRadius: 18, padding: 22, width: '100%', maxWidth: 360 };
  const field = { display: 'block', width: '100%', margin: '8px 0', padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid #ccd' };
  const button = { ...field, border: 0, background: '#ff9418', color: '#fff', fontWeight: 700 };

  return <div style={overlay}>
    <div style={box}>
      <h3 style={{ marginTop: 0 }}>Mon compte</h3>
      {session ? <>
        <p>{session.user.email}</p>
        <p><b>{roles[role] || '...'}</b></p>
        {role === 'admin' && <button style={{ ...button, background: '#34465d' }} onClick={onAdmin}>Gérer les annonces</button>}
        <button style={button} onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </> : <form onSubmit={login}>
        <input style={field} type="email" placeholder="Email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <input style={field} type="password" placeholder="Mot de passe" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
        <button style={button} disabled={busy}>{busy ? 'Connexion...' : 'Se connecter'}</button>
      </form>}
      {message && <p role="status">{message}</p>}
      <button style={{ ...field, background: '#eee' }} onClick={onClose}>Fermer</button>
    </div>
  </div>;
}
