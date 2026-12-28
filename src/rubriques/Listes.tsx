import { useState } from 'react';
import { AvisIA, useIA } from '../composants/Avis';
import { Portrait } from '../composants/Images';
import { Ajout, LienFiche, Statut } from '../composants/Fiche';
import { Fil } from '../composants/Fil';
import { useStudio } from '../lib/studio';
import { STATUTS, TYPES, type Fiche } from '../lib/types';

export function Liste({ type }: { type: string }) {
  const { fiches } = useStudio();
  const [q, setQ] = useState(''), [s, setS] = useState('');
  const T = TYPES[type], l = fiches.filter((f) => f.type === type && !f.supprime_le && (!s || f.statut === s) && (!q || (f.titre + ' ' + f.resume + ' ' + Object.values(f.donnees).join(' ')).toLowerCase().includes(q.toLowerCase())));
  // Ce qui est validé d'abord, puis ce qui est encore en travail
  const groupes = ([['Validé', l.filter((f) => f.statut === 'valide')], ['En cours', l.filter((f) => !['valide', 'refuse', 'archive'].includes(f.statut))], ['Refusé ou archivé', l.filter((f) => f.statut === 'refuse' || f.statut === 'archive')]] as [string, Fiche[]][]).filter(([, g]) => g.length);
  const rendre = (g: Fiche[]) => type === 'personnage' ? <div className="heros">{g.map((f) => <a key={f.id} href={'#/fiche/' + f.id}><Portrait f={f} /><strong>{f.titre}</strong><span>{[f.donnees.age && f.donnees.age + ' ans', f.donnees.signature].filter(Boolean).join(', ') || 'À définir'}</span><Statut s={f.statut} /></a>)}</div>
    : type === 'univers' ? [...new Set(g.map((f) => f.donnees.categorie || 'Sans catégorie'))].map((c) => { const x = g.filter((f) => (f.donnees.categorie || 'Sans catégorie') === c); return <details key={c} className="groupe" open={!!q || !!s || undefined}><summary>{c} ({x.length})</summary>{x.map((f) => <LienFiche key={f.id} f={f} />)}</details>; })
      : g.map((f) => type === 'saison' ? <Branche key={f.id} f={f} /> : <LienFiche key={f.id} f={f} />);
  return <section className="page"><h1>{type === 'saison' ? 'Histoire' : T.pluriel}</h1><Ajout type={type} />
    <div className="ligne"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher" /><select value={s} onChange={(e) => setS(e.target.value)} aria-label="Statut"><option value="">Tous les statuts</option>{Object.entries(STATUTS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
    {groupes.map(([n, g]) => <div key={n} className="enfants">{(groupes.length > 1 || n !== 'Validé') && <h2>{n} ({g.length})</h2>}{rendre(g)}</div>)}
    {type === 'saison' && <Orphelins />}
    {!l.length && <p className="gris">{q || s ? 'Aucun résultat.' : 'Rien ici pour l’instant.'}</p>}</section>;
}
function Branche({ f }: { f: Fiche }) {
  const { fiches } = useStudio(), e = fiches.filter((x) => x.parent_id === f.id && !x.supprime_le);
  return <div className="branche"><LienFiche f={f} />{e.length > 0 && <details><summary>{e.length} {TYPES[e[0].type][e.length > 1 ? 'pluriel' : 'nom'].toLowerCase()}</summary>{e.map((x) => <Branche key={x.id} f={x} />)}</details>}</div>;
}
function Orphelins() {
  const { fiches } = useStudio(), l = fiches.filter((f) => TYPES[f.type]?.parent && !f.parent_id && !f.supprime_le);
  return l.length ? <><h2>Sans rattachement</h2>{l.map((f) => <LienFiche key={f.id} f={f} />)}</> : null;
}
export function Corbeille() {
  const { fiches } = useStudio(), l = fiches.filter((f) => f.supprime_le);
  return <section className="page"><h1>Corbeille</h1><p className="gris">Rien n’est effacé définitivement. Ouvre une fiche pour la récupérer.</p>{l.map((f) => <LienFiche key={f.id} f={f} />)}{!l.length && <p>La corbeille est vide.</p>}</section>;
}
export const Discussion = () => <section className="page"><h1>Discussion</h1><Fil entite={null} /></section>;
export function AvisProjet() { const ia = useIA(); return <section className="page"><h1>Avis de l’IA</h1>{ia ? <AvisIA /> : <p>L’IA n’est pas encore installée.</p>}</section>; }
export function Plus() { const ia = useIA(); return <section className="page"><h1>Plus</h1>{[['liste/univers', 'Univers'], ['liste/decision', 'Décisions'], ['discussion', 'Discussion'], ...(ia ? [['avis', 'Avis de l’IA sur le projet']] : []), ['activite', 'Dernières modifications'], ['importer', 'Importer'], ['corbeille', 'Corbeille'], ['parametres', 'Paramètres et sauvegardes']].map(([h, n]) => <a key={h} className="lien-fiche" href={'#/' + h}><strong>{n}</strong></a>)}</section>; }
