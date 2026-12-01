import React, { useState } from 'react';
import Account from './Account.jsx';
import AddListing from './AddListing.jsx';
import Listings, { AdminPanel } from './Listings.jsx';

const categories = [
  { name: 'Appartements', icon: '▥', detail: 'Découvrir les appartements', cls: 'apartments' },
  { name: 'Villas', icon: '⌂', detail: 'Maisons et villas', cls: 'villas' },
  { name: 'Terrains', icon: '▧', detail: 'Terrains à bâtir', cls: 'land' },
  { name: 'Locaux commerciaux', icon: '▤', detail: 'Espaces professionnels', cls: 'shops' },
];

export default function App() {
  const [type, setType] = useState('Tous les biens');
  const [district, setDistrict] = useState('Tout El Oued');
  const [budget, setBudget] = useState('Sans limite');
  const [notice, setNotice] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [version, setVersion] = useState(0);

  function search(e) {
    e.preventDefault();
    setNotice(`Recherche : ${type} · ${district} · ${budget}. Les annonces seront affichées ici dès leur publication.`);
  }

  return <main>
    <header className="topbar">
      <a className="brand" href="#" aria-label="SOUF Immobilier accueil">
        <span className="brand-mark">⌂</span><span>SOUF <b>IMMOBILIER</b></span>
      </a>
      <nav>
        <a className="active" href="#">Accueil</a>
        <a href="#categories">À vendre</a>
        <a href="#categories">À louer</a>
        <a href="#services">Nos services</a>
        <a href="#about">À propos</a>
        <a href="#contact">Contact</a>
      </nav>
      <button className="account" onClick={() => setAccountOpen(true)}>Mon compte</button>
      <button className="post" onClick={() => setPostOpen(true)}>＋ Déposer une annonce</button>
    </header>

    <section className="hero">
      <div className="shade"></div>
      <div className="hero-content">
        <div className="location">⌖ &nbsp; El Oued · Algérie</div>
        <h1><em>SOUF</em> Immobilier</h1>
        <h2>Trouvez votre bien idéal à El Oued</h2>
        <div className="benefits"><span>⌂ &nbsp; Vente & location</span><span>♢ &nbsp; Sécurité & confiance</span><span>♧ &nbsp; Accompagnement personnalisé</span></div>
        <form className="search" onSubmit={search}>
          <label>Type de bien<select value={type} onChange={e=>setType(e.target.value)}><option>Tous les biens</option><option>Appartement</option><option>Villa</option><option>Terrain</option><option>Local commercial</option></select></label>
          <label>Localisation<select value={district} onChange={e=>setDistrict(e.target.value)}><option>Tout El Oued</option><option>Centre-ville</option><option>18 Février</option><option>Chott</option><option>Robbah</option></select></label>
          <label>Budget<select value={budget} onChange={e=>setBudget(e.target.value)}><option>Sans limite</option><option>Moins de 30 000 DA</option><option>30 000 – 60 000 DA</option><option>Plus de 60 000 DA</option></select></label>
          <button type="submit">⌕ &nbsp; Rechercher</button>
        </form>
        {notice && <p className="notice" role="status">{notice}</p>}
      </div>
    </section>

    <section className="categories" id="categories">
      {categories.map(c=><button className={`category ${c.cls}`} key={c.name} onClick={()=>setNotice(`Catégorie sélectionnée : ${c.name}. Les annonces seront connectées ici.`)}>
        <span className="cat-icon">{c.icon}</span><span><b>{c.name}</b><small>{c.detail}</small></span><span className="arrow">→</span>
      </button>)}
    </section>

    <Listings version={version} />

    <section className="services" id="services">
      <div><b>♧</b> Accompagnement personnalisé</div><div><b>◇</b> Annonces vérifiées par l’administration</div><div><b>⌁</b> Mise en relation sécurisée</div>
    </section>
    <footer id="about"><span>© {new Date().getFullYear()} SOUF Immobilier</span><span id="contact">Votre partenaire immobilier à El Oued</span></footer>
    {accountOpen && <Account onClose={() => setAccountOpen(false)} onAdmin={() => { setAccountOpen(false); setAdminOpen(true); }} />}
    {postOpen && <AddListing onClose={() => setPostOpen(false)} onLogin={() => { setPostOpen(false); setAccountOpen(true); }} />}
    {adminOpen && <AdminPanel onClose={() => { setAdminOpen(false); setVersion(v => v + 1); }} />}
  </main>;
}
