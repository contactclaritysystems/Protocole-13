import { Fragment, useMemo, useState } from 'react';
import { useIA } from '../composants/Avis';
import { listeImages, Portrait } from '../composants/Images';
import { Copier, PromptsGardes, useReels } from '../composants/Prompts';
import { api, traduire } from '../lib/api';
import { lookPret, promptEquipe, STYLE } from '../lib/prompts';
import { useStudio } from '../lib/studio';
import { TYPES, type Fiche } from '../lib/types';

export function CreerImages() {
  const { projet, fiches, majProjet, dire } = useStudio(), ia = useIA(), reels = useReels();
  const actuel = projet.donnees.style_images || STYLE, [style, setStyle] = useState(actuel), [occupe, setOccupe] = useState(false);
  const l = fiches.filter((f) => !f.supprime_le && !['archive', 'refuse'].includes(f.statut)), heros = l.filter((f) => f.type === 'personnage' && f.donnees.categorie === 'Héros principal'), autres = l.filter((f) => f.type === 'personnage' && f.donnees.categorie !== 'Héros principal');
  const manque = heros.filter((f) => !lookPret(f));
  const garder = async () => { setOccupe(true); try { majProjet(await api.reglerProjet(projet.id, { style_images: style.trim() })); dire('Style enregistré'); } catch (e) { dire(traduire(e).message); } setOccupe(false); };
  const etat = (f: Fiche) => { const n = listeImages(f).length; return n ? `${n} image${n > 1 ? 's' : ''}` : f.type === 'personnage' && !lookPret(f) ? 'Look à décider' : 'À créer'; };
  const rayon = (titre: string, x: Fiche[]) => x.length > 0 && <details className="rayon"><summary><strong>{titre}</strong><span className="gris">{x.filter((f) => listeImages(f).length).length} sur {x.length}</span></summary>{x.map((f) => <a key={f.id} className="lien-fiche ligne-image" href={`#/fiche/${f.id}`}>{f.type === 'personnage' && <Portrait f={f} />}<strong>{f.titre}</strong><span className="gris">{etat(f)}</span></a>)}</details>;
  const equipe = useMemo(() => reels && heros.length && !manque.length ? { equipe: promptEquipe('equipe', heros, actuel, projet.titre, reels), affiche: promptEquipe('affiche', heros, actuel, projet.titre, reels) } : null, [reels, fiches, actuel, projet.titre]); // eslint-disable-line react-hooks/exhaustive-deps
  const univers = (c: string[]) => l.filter((f) => f.type === 'univers' && c.includes(f.donnees.categorie));
  return <section className="page"><h1>Créer les images</h1><p>Le studio écrit le prompt, tu le colles dans ChatGPT, puis tu ajoutes l’image dans la fiche, onglet « Images ».</p>
    {ia && manque.length > 0 && <a className="imaginer" href="#/looks"><strong>Imaginer les looks avec l’IA</strong><span>{manque.length} héros sans apparence</span></a>}
    <details className="rayon"><summary><strong>Style du manga</strong><span className="gris">{projet.donnees.style_images ? 'Le vôtre' : 'Proposition'}</span></summary><p className="gris">Ajouté à tous les prompts, pour garder le même dessin partout.</p><textarea aria-label="Style du manga" className="prompt" value={style} maxLength={2000} onChange={(e) => setStyle(e.target.value)} /><button className="fort" disabled={occupe || !style.trim() || style.trim() === projet.donnees.style_images} onClick={garder}>Enregistrer le style</button>{style.trim() !== STYLE && <button onClick={() => setStyle(STYLE)}>Reprendre le style conseillé</button>}</details>
    {rayon('Les héros', heros)}
    <details className="rayon"><summary><strong>L’équipe et l’affiche</strong></summary>{equipe ? <><p>Joins d’abord les planches de référence, dans cet ordre : {heros.map((f) => f.titre).join(', ')}.</p><h2>L’équipe</h2><Copier texte={equipe.equipe} cle="equipe" nom="L’équipe" /><h2>L’affiche</h2><Copier texte={equipe.affiche} cle="equipe" nom="L’affiche" /><p className="gris">Pour l’installer : Plus, puis Sauvegarde et réglages.</p></> : <p>{manque.length ? `Disponible quand les looks seront décidés. Il manque : ${manque.map((f) => f.titre).join(', ')}.` : 'Préparation…'}</p>}<PromptsGardes cle="equipe" /></details>
    {rayon('Les autres personnages', autres)}{rayon('Les lieux', univers(['Lieu', 'Réalité']))}{rayon('Créatures, objets et symboles', univers(['Créature', 'Objet', 'Symbole', 'Organisation']))}
    {['saison', 'chapitre', 'episode', 'scene', 'video'].map((t) => <Fragment key={t}>{rayon(`Les ${TYPES[t].pluriel.toLowerCase()}`, l.filter((f) => f.type === t))}</Fragment>)}
  </section>;
}
