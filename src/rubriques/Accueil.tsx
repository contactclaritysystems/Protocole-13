import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import type { Message, Revision } from '../lib/types';
import { Affiche, AffichePrivee } from '../composants/Affiche';
import { Portrait } from '../composants/Images';
import { LienFiche, Statut } from '../composants/Fiche';

const JOUR = 864e5;
export function Accueil() {
  const { projet, fiches, nom, surMessage } = useStudio();
  const [act, setAct] = useState<Revision[]>([]), [msg, setMsg] = useState<Message[]>([]), [sauv, setSauv] = useState<string | null | undefined>();
  const n = fiches.reduce((s, f) => s + f.version, 0);
  useEffect(() => { api.activite(projet.id).then(setAct).catch(() => {}); }, [projet.id, n]);
  useEffect(() => { const l = () => { api.derniers(projet.id).then(setMsg).catch(() => {}); }; l(); return surMessage(l); }, [projet.id, surMessage]);
  useEffect(() => { api.derniereSauvegarde(projet.id).then(setSauv).catch(() => {}); }, [projet.id]);
  const v = fiches.filter((f) => !f.supprime_le), de = (t: string) => v.filter((f) => f.type === t);
  const heros = de('personnage').filter((f) => f.donnees.categorie === 'Héros principal'), attente = v.filter((f) => f.statut === 'a_valider');
  const valides = v.filter((f) => f.statut === 'valide').length;
  const etat = v.length ? `${valides} fiches validées sur ${v.length}` : 'Le studio est prêt, aucune fiche pour l’instant';
  return <section className="page">{projet.donnees.affiche ? <AffichePrivee chemin={projet.donnees.affiche} titre={projet.titre} sousTitre={etat} /> : <Affiche titre={projet.titre} sousTitre={etat} />}
    {sauv !== undefined && v.length > 0 && (!sauv || Date.now() - +new Date(sauv) > 7 * JOUR) && <a className="alerte" href="#/parametres">{sauv ? 'Dernière sauvegarde il y a plus de 7 jours.' : 'Aucune sauvegarde n’a encore été faite.'} Sauvegarder maintenant</a>}
    {heros.length > 0 && <><h2>Héros principaux</h2><div className="heros">{heros.map((f) => <a key={f.id} href={'#/fiche/' + f.id}><Portrait f={f} /><strong>{f.titre}</strong><span>{f.donnees.signature || 'Signature à définir'}</span><Statut s={f.statut} /></a>)}</div></>}
    <div className="deux-col"><div><h2>Saisons</h2>{de('saison').map((f) => <LienFiche key={f.id} f={f} />)}{!de('saison').length && <p className="gris">Aucune saison.</p>}</div>
      <div><h2>Vidéos</h2>{de('video').slice(0, 5).map((f) => <LienFiche key={f.id} f={f} />)}{de('video').length > 5 && <a href="#/liste/video">Voir les {de('video').length} vidéos</a>}{!de('video').length && <p className="gris">Aucune vidéo.</p>}</div>
      <div><h2>À valider</h2>{attente.slice(0, 6).map((f) => <LienFiche key={f.id} f={f} />)}{!attente.length && <p className="gris">Rien en attente.</p>}</div>
      <div><h2>Derniers messages</h2>{msg.map((m) => <a key={m.id} className="lien-fiche" href="#/discussion"><strong>{nom(m.auteur)}</strong><span className="gris">{quand(m.cree_le)}</span><span className="deux">{m.texte}</span></a>)}{!msg.length && <p className="gris">Aucun message.</p>}</div></div>
    <h2>Dernières modifications</h2>{act.map((r) => <a key={r.id} className="lien-fiche" href={'#/fiche/' + r.entite_id}><strong>{r.apres.titre}</strong><span className="gris">{nom(r.auteur)}, {quand(r.cree_le)}</span></a>)}{!act.length && <p className="gris">Aucune modification.</p>}
  </section>;
}
