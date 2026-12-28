import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import { STATUTS, TYPES, type Revision } from '../lib/types';
import { Affiche, AffichePrivee } from '../composants/Affiche';
import { LienFiche } from '../composants/Fiche';

const JOUR = 864e5;
// Statuts qui demandent encore un travail, du plus avancé au moins avancé
const ENSUITE = ['discussion', 'a_verifier', 'proposition', 'idee'];
export function Accueil() {
  const { projet, fiches } = useStudio();
  const [sauv, setSauv] = useState<string | null | undefined>();
  useEffect(() => { api.derniereSauvegarde(projet.id).then(setSauv).catch(() => {}); }, [projet.id]);
  const suivies = fiches.filter((f) => !f.supprime_le && f.statut !== 'archive' && f.statut !== 'refuse');
  const avec = (s: string) => suivies.filter((f) => f.statut === s), attente = avec('a_valider'), valides = avec('valide').length, reste = suivies.length - valides;
  const etat = !suivies.length ? 'Le studio est prêt, aucune fiche pour l’instant' : reste ? `${valides} fiches validées, ${reste} à finir` : 'Tout est validé';
  return <section className="page">{projet.donnees.affiche ? <AffichePrivee chemin={projet.donnees.affiche} titre={projet.titre} sousTitre={etat} /> : <Affiche titre={projet.titre} sousTitre={etat} />}
    {sauv !== undefined && fiches.length > 0 && (!sauv || Date.now() - +new Date(sauv) > 7 * JOUR) && <a className="alerte" href="#/parametres">{sauv ? 'Dernière sauvegarde il y a plus de 7 jours.' : 'Aucune sauvegarde n’a encore été faite.'} Sauvegarder maintenant</a>}
    <h2>À valider ({attente.length})</h2>
    {attente.length ? <p className="gris">Ouvre une fiche, vérifiez-la à deux, puis passe son statut à « Validé ». Elle quitte alors cette liste.</p> : <p className="gris">Rien à valider pour l’instant.</p>}
    {Object.keys(TYPES).map((t) => { const l = attente.filter((f) => f.type === t); return l.length ? <div key={t} className="enfants"><h3>{TYPES[t].pluriel}</h3>{l.map((f) => <LienFiche key={f.id} f={f} />)}</div> : null; })}
    {reste > attente.length && <><h2>À travailler ensuite ({reste - attente.length})</h2><p className="gris">Pas encore prêtes à être validées. Quand une fiche est complète, passe-la à « À valider ».</p>
      {ENSUITE.map((s) => { const l = avec(s); return l.length ? <details key={s} className="groupe"><summary>{STATUTS[s]} ({l.length})</summary>{l.map((f) => <LienFiche key={f.id} f={f} />)}</details> : null; })}</>}
  </section>;
}

export function Activite() {
  const { projet, fiches, nom } = useStudio();
  const [act, setAct] = useState<Revision[] | null>(null), n = fiches.reduce((s, f) => s + f.version, 0);
  useEffect(() => { api.activite(projet.id).then(setAct).catch(() => {}); }, [projet.id, n]);
  return <section className="page"><h1>Dernières modifications</h1>{act?.map((r) => <a key={r.id} className="lien-fiche" href={'#/fiche/' + r.entite_id}><strong>{r.apres.titre}</strong><span className="gris">{nom(r.auteur)}, {quand(r.cree_le)}</span></a>)}{act && !act.length && <p className="gris">Aucune modification.</p>}</section>;
}
