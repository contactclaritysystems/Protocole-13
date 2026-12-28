import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { PageFiche } from './composants/Fiche';
import { oublierImages } from './composants/Images';
import { api, configure, sb, traduire } from './lib/api';
import { FournisseurStudio, Ouverture, Pastille, useNonLus } from './lib/studio';
import { TYPES, type Membre, type Projet } from './lib/types';
import { Accueil, Activite } from './rubriques/Accueil';
import { useIA } from './composants/Avis';
import { AvisProjet, Corbeille, Discussion, Liste, Plus } from './rubriques/Listes';
import { Imaginer } from './rubriques/Imaginer';
import { CreerImages } from './rubriques/CreerImages';
import { Importer } from './rubriques/Importer';
import { Parametres } from './rubriques/Parametres';

const MENU: [string, string, string, boolean][] = [
  ['accueil', 'Accueil', 'M4 11l8-7 8 7v9H4z', true], ['liste/personnage', 'Personnages', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-6 15-6 16 0', true],
  ['liste/saison', 'Histoire', 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14', true], ['liste/video', 'Vidéos', 'M4 5h16v14H4zM10 9l5 3-5 3z', true],
  ['liste/decision', 'Décisions', 'M5 12l4 4L19 6', false], ['liste/univers', 'Univers', 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c-5 6-5 12 0 18M12 3c5 6 5 12 0 18', false], ['discussion', 'Discussion', 'M4 5h16v11h-9l-5 4v-4H4z', false],
  ['images', 'Créer les images', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', false], ['avis', 'Avis IA', 'M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', false], ['activite', 'Modifications', 'M12 7v5l4 2M21 12a9 9 0 11-3-6.7M21 3v5h-5', false], ['importer', 'Importer', 'M12 4v11M7 10l5 5 5-5M5 20h14', false], ['corbeille', 'Corbeille', 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', false], ['parametres', 'Paramètres', 'M4 7h16M4 12h16M4 17h16M8 5v4M15 10v4M10 15v4', false],
];
const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'accueil';

export function App() {
  const [session, setSession] = useState<Session | null | undefined>();
  const [p, setP] = useState<{ projet: Projet | null; membres: Membre[] } | null>(null), [erreur, setErreur] = useState(''), [essai, setEssai] = useState(0);
  useEffect(() => { sb.auth.getSession().then(({ data }) => setSession(data.session)); const { data } = sb.auth.onAuthStateChange((_, s) => setSession(s)); return () => data.subscription.unsubscribe(); }, []);
  const moi = session?.user.id;
  useEffect(() => oublierImages, [moi]);
  useEffect(() => { setP(null); setErreur(''); if (!moi) return; let actif = true; (async () => { const projet = await api.projet(), membres = projet ? await api.membres(projet.id) : []; if (actif) setP({ projet, membres }); })().catch((e) => { if (actif) setErreur(traduire(e).message); }); return () => { actif = false; }; }, [moi, essai]);
  if (!configure) return <Porte><p>Il reste à renseigner l’adresse Supabase du projet.</p></Porte>;
  if (session === undefined) return <Ouverture />;
  if (!moi) return <Connexion />;
  if (erreur) return <Porte><p>{erreur}</p><button className="fort" onClick={() => setEssai(essai + 1)}>Réessayer</button><button onClick={() => sb.auth.signOut({ scope: 'local' })}>Se déconnecter</button></Porte>;
  if (!p) return <Ouverture />;
  if (!p.projet) return <Porte><p>Ce compte n’est membre d’aucun projet.</p><button onClick={() => sb.auth.signOut({ scope: 'local' })}>Se déconnecter</button></Porte>;
  return <FournisseurStudio key={moi} moi={moi} projet={p.projet} membres={p.membres}><Cadre /></FournisseurStudio>;
}
function Cadre() {
  const [r, setR] = useState(route), ia = useIA(), n = useNonLus();
  // Numérote les pages visitées, pour que la flèche de retour ne fasse jamais sortir du studio
  useEffect(() => { let n: number = history.state?.n ?? 0; history.replaceState({ n }, ''); const f = () => { if (typeof history.state?.n === 'number') n = history.state.n; else history.replaceState({ n: ++n }, ''); setR(route()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [a, b, c] = r.split('/');
  const page = a === 'fiche' && b ? <PageFiche key={b + (c ?? '')} id={b} depart={c} /> : a === 'liste' && TYPES[b] ? <Liste key={b} type={b} /> : a === 'discussion' ? <Discussion /> : a === 'imaginer' ? <Imaginer key="heros" mode="heros" /> : a === 'looks' ? <Imaginer key="looks" mode="looks" /> : a === 'images' ? <CreerImages /> : a === 'avis' ? <AvisProjet /> : a === 'activite' ? <Activite /> : a === 'importer' ? <Importer /> : a === 'corbeille' ? <Corbeille /> : a === 'parametres' ? <Parametres /> : a === 'plus' ? <Plus /> : <Accueil />;
  return <div className="cadre"><nav aria-label="Rubriques">{MENU.filter(([h]) => h !== 'avis' || ia).map(([h, titre, d, mobile]) => <a key={h} href={'#/' + h} className={mobile ? '' : 'large'} aria-current={r === h ? 'page' : undefined}><Icone d={d} />{titre}{h === 'discussion' && <Pastille n={n} />}</a>)}<a href="#/plus" className="petit" aria-current={['plus', 'discussion', 'avis', 'activite', 'importer', 'corbeille', 'parametres', 'liste/univers', 'liste/decision'].includes(r) ? 'page' : undefined}><Icone d="M5 12h.01M12 12h.01M19 12h.01" />Plus<Pastille n={n} /></a></nav><main>{page}</main></div>;
}
const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const Porte = ({ children }: { children: React.ReactNode }) => <div className="porte"><div><h1>Le Protocole 13</h1>{children}</div></div>;
function Connexion() {
  const [e, setE] = useState(''), [m, setM] = useState(''), [x, setX] = useState(''), [occupe, setOccupe] = useState(false);
  return <Porte><form onSubmit={async (ev) => { ev.preventDefault(); setOccupe(true); setX(''); const { error } = await sb.auth.signInWithPassword({ email: e.trim(), password: m }); if (error) setX(/invalid/i.test(error.message) ? 'E-mail ou mot de passe incorrect.' : 'Connexion impossible : ' + error.message); setOccupe(false); }}>
    <label>E-mail<input type="email" autoComplete="username" required value={e} onChange={(v) => setE(v.target.value)} /></label><label>Mot de passe<input type="password" autoComplete="current-password" required value={m} onChange={(v) => setM(v.target.value)} /></label><button className="fort" disabled={occupe}>Se connecter</button><p role="alert">{x}</p></form></Porte>;
}
