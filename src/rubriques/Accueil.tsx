import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Pastille, quand, useNonLus, useStudio } from '../lib/studio';
import { STATUTS, TYPES, type Revision } from '../lib/types';
import { Affiche, AffichePrivee } from '../composants/Affiche';
import { LienFiche } from '../composants/Fiche';

const JOUR = 864e5;
// Statuts qui demandent encore un travail, du plus avancé au moins avancé
const ENSUITE = ['discussion', 'a_verifier', 'proposition', 'idee'];
export function Accueil() {
  const { projet, fiches, nom, moi } = useStudio(), n = useNonLus();
  const [sauv, setSauv] = useState<string | null | undefined>();
  useEffect(() => { api.derniereSauvegarde(projet.id).then(setSauv).catch(() => {}); }, [projet.id]);
  const suivies = fiches.filter((f) => !f.supprime_le && f.statut !== 'archive' && f.statut !== 'refuse');
  const avec = (s: string) => suivies.filter((f) => f.statut === s), attente = avec('a_valider'), valides = avec('valide').length, reste = suivies.length - valides;
  const premier = Object.keys(TYPES).find((t) => attente.some((f) => f.type === t));
  const etat = !suivies.length ? 'Le studio est prêt, aucune fiche pour l’instant' : reste ? `${valides} validée${valides > 1 ? 's' : ''}, ${reste} à finir` : 'Tout est validé';
  return <section className="page"><div className="salut"><strong>Salut {nom(moi)}</strong><a href="#/discussion" aria-label="Ouvrir la discussion"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg><Pastille n={n} /></a></div>{projet.donnees.affiche ? <AffichePrivee chemin={projet.donnees.affiche} titre={projet.titre} sousTitre={etat} /> : <Affiche titre={projet.titre} sousTitre={etat} />}
    {sauv !== undefined && fiches.length > 0 && (!sauv || Date.now() - +new Date(sauv) > 7 * JOUR) && <a className="alerte" href="#/parametres">{sauv ? 'Dernière sauvegarde il y a plus de 7 jours.' : 'Aucune sauvegarde n’a encore été faite.'} Sauvegarder maintenant</a>}
    <h2>À valider ({attente.length})</h2>
    {!attente.length && <p className="gris">Rien à valider pour l’instant.</p>}
    {Object.keys(TYPES).map((t) => { const l = attente.filter((f) => f.type === t); return l.length ? <details key={t} className="rayon" open={t === premier}><summary><strong>{TYPES[t].pluriel}</strong><span className="gris">{l.length}</span></summary>{l.map((f) => <LienFiche key={f.id} f={f} statut={false} />)}</details> : null; })}
    {reste > attente.length && <><h2>À compléter ({reste - attente.length})</h2>
      {ENSUITE.map((s) => { const l = avec(s); return l.length ? <details key={s} className="rayon"><summary><strong>{STATUTS[s]}</strong><span className="gris">{l.length}</span></summary>{l.map((f) => <LienFiche key={f.id} f={f} statut={false} />)}</details> : null; })}</>}
  </section>;
}

export function Activite() {
  const { projet, fiches, nom } = useStudio();
  const [act, setAct] = useState<Revision[] | null>(null), n = fiches.reduce((s, f) => s + f.version, 0);
  useEffect(() => { api.activite(projet.id).then(setAct).catch(() => {}); }, [projet.id, n]);
  return <section className="page"><h1>Dernières modifications</h1>{act?.map((r) => <a key={r.id} className="lien-fiche" href={'#/fiche/' + r.entite_id}><strong>{r.apres.titre}</strong><span className="gris">{nom(r.auteur)}, {quand(r.cree_le)}</span></a>)}{act && !act.length && <p className="gris">Aucune modification.</p>}</section>;
}
