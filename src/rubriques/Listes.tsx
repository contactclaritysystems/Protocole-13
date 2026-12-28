import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { AvisIA, useIA } from '../composants/Avis';
import { Portrait } from '../composants/Images';
import { Ajout, LienFiche, Statut } from '../composants/Fiche';
import { Fil } from '../composants/Fil';
import { Pastille, useNonLus, useStudio } from '../lib/studio';
import { TYPES, type Fiche } from '../lib/types';

export function Liste({ type }: { type: string }) {
  const { fiches } = useStudio();
  const ia = useIA(), [q, setQ] = useState(''), [ajout, setAjout] = useState(false);
  const T = TYPES[type], l = fiches.filter((f) => f.type === type && !f.supprime_le && (!q || (f.titre + ' ' + f.resume + ' ' + Object.values(f.donnees).join(' ')).toLowerCase().includes(q.toLowerCase())));
  const ferme = (f: Fiche) => f.statut === 'refuse' || f.statut === 'archive';
  // Ce qui est validé d'abord, puis ce qui est encore en travail
  const groupes = ([['Validé', l.filter((f) => f.statut === 'valide')], ['En cours', l.filter((f) => f.statut !== 'valide' && !ferme(f))], ['Refusé ou archivé', l.filter(ferme)]] as [string, Fiche[]][]).filter(([, g]) => g.length);
  const rendre = (g: Fiche[], statut: boolean) => type === 'personnage' ? <div className="heros">{g.map((f) => <a key={f.id} href={'#/fiche/' + f.id}><Portrait f={f} /><strong>{f.titre}</strong>{f.donnees.signature && <span>{f.donnees.signature}</span>}{statut && <Statut s={f.statut} />}</a>)}</div>
    : g.map((f) => type === 'saison' ? <Branche key={f.id} f={f} statut={statut} /> : <LienFiche key={f.id} f={f} statut={statut} />);
  return <section className="page"><h1>{type === 'saison' ? 'Histoire' : T.pluriel}</h1>
    <div className="ligne"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher" /><button className="rond" aria-label={T.nouveau} aria-expanded={ajout} onClick={() => setAjout(!ajout)}>{ajout ? '×' : '+'}</button></div>
    {ajout && <Ajout type={type} />}
    {type === 'personnage' && ia && <a className="imaginer" href="#/imaginer"><strong>Imaginer les héros avec l’IA</strong><span>À partir du vrai caractère des enfants</span></a>}
    {type === 'univers' ? <Rayons l={l} ouvert={!!q} /> : groupes.map(([n, g]) => <div key={n} className="enfants">{groupes.length > 1 && <h2>{n}</h2>}{rendre(g, n !== 'Validé')}</div>)}
    {type === 'saison' && <Orphelins />}
    {!l.length && <p className="gris">{q ? 'Aucun résultat.' : 'Rien ici pour l’instant.'}</p>}</section>;
}
// L'univers est rangé par rayon ; un rayon d'une seule fiche s'affiche directement
function Rayons({ l, ouvert }: { l: Fiche[]; ouvert: boolean }) {
  const m = new Map<string, Fiche[]>(), rang = (f: Fiche) => f.statut === 'valide' ? 0 : 1;
  l.forEach((f) => { const c = f.donnees.categorie || 'Sans catégorie'; m.set(c, [...(m.get(c) ?? []), f]); });
  const vieux = (f: Fiche) => f.statut === 'archive' || f.statut === 'refuse', seules = [...m.values()].filter((g) => g.length === 1).flat(), carte = (f: Fiche) => <LienFiche key={f.id} f={f} statut={f.statut !== 'valide'} />, rayons = [...m].filter(([, g]) => g.length > 1).sort(([a], [b]) => +(a === 'Document source') - +(b === 'Document source'));
  return <>{seules.filter((f) => !vieux(f)).map(carte)}{rayons.map(([c, g]) => <details key={c + ouvert} className="rayon" open={ouvert}><summary><strong>{c}</strong><span className="gris">{g.length}</span></summary>{[...g].sort((a, b) => rang(a) - rang(b)).map(carte)}</details>)}{seules.filter(vieux).map(carte)}</>;
}
function Branche({ f, statut = true }: { f: Fiche; statut?: boolean }) {
  const { fiches } = useStudio(), e = fiches.filter((x) => x.parent_id === f.id && !x.supprime_le);
  return <div className="branche"><LienFiche f={f} statut={statut} />{e.length > 0 && <details><summary>{e.length} {TYPES[e[0].type][e.length > 1 ? 'pluriel' : 'nom'].toLowerCase()}</summary>{e.map((x) => <Branche key={x.id} f={x} />)}</details>}</div>;
}
function Orphelins() {
  const { fiches } = useStudio(), l = fiches.filter((f) => TYPES[f.type]?.parent && !f.parent_id && !f.supprime_le);
  return l.length ? <><h2>Sans rattachement</h2>{l.map((f) => <LienFiche key={f.id} f={f} />)}</> : null;
}
export function Corbeille() {
  const { fiches } = useStudio(), l = fiches.filter((f) => f.supprime_le);
  return <section className="page"><h1>Corbeille</h1><p className="gris">Rien n’est effacé définitivement. Ouvre une fiche pour la récupérer.</p>{l.map((f) => <LienFiche key={f.id} f={f} />)}{!l.length && <p>La corbeille est vide.</p>}</section>;
}
export function Discussion() {
  const { projet, fiches, nonLus } = useStudio(), [fils, setFils] = useState<{ id: string; entite_id: string | null }[]>([]), cles = Object.keys(nonLus).sort().join();
  useEffect(() => { if (cles) api.fils(projet.id).then(setFils).catch(() => {}); }, [projet.id, cles]);
  const autres = fils.flatMap((x) => { const f = nonLus[x.id] ? fiches.find((y) => y.id === x.entite_id) : null; return f ? [{ f, n: nonLus[x.id] }] : []; });
  return <section className="page"><h1>Discussion</h1>{autres.map(({ f, n }) => <a key={f.id} className="lien-fiche ligne-image" href={`#/fiche/${f.id}/discussion`}><strong>Message sur {f.titre}</strong><Pastille n={n} /></a>)}<Fil entite={null} /></section>;
}
export function AvisProjet() { const ia = useIA(); return <section className="page"><h1>Avis de l’IA</h1>{ia ? <AvisIA /> : <p>L’IA n’est pas encore installée.</p>}</section>; }
export function Plus() {
  const ia = useIA(), n = useNonLus(), bloc = (titre: string, l: string[][]) => <><h2>{titre}</h2><div className="menu">{l.map(([h, t, d]) => <a key={h} href={'#/' + h}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg><strong>{t}</strong>{h === 'discussion' && <Pastille n={n} />}</a>)}</div></>;
  return <section className="page"><h1>Plus</h1>
    {bloc('Le manga', [['discussion', 'Discussion', 'M4 5h16v11H9l-5 4z'], ['images', 'Créer les images', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01'], ['liste/decision', 'Décisions', 'M5 12l4 4L19 6'], ['liste/univers', 'Univers', 'M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18'], ...(ia ? [['avis', 'Avis IA sur le projet', 'M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z']] : [])])}
    {bloc('Outils', [['parametres', 'Sauvegarde et réglages', 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4'], ['activite', 'Dernières modifications', 'M12 7v5l4 2M21 12a9 9 0 11-3-6.7M21 3v5h-5'], ['importer', 'Importer', 'M12 4v11M7 10l5 5 5-5M5 20h14'], ['corbeille', 'Corbeille', 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13']])}</section>;
}
