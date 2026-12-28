import { useEffect, useMemo, useState } from 'react';
import { api, traduire } from '../lib/api';
import { lookPret, presents, prompt, sortes, STYLE, type Reels } from '../lib/prompts';
import { useStudio } from '../lib/studio';
import type { Fiche } from '../lib/types';

// Prénoms réels, lus seulement pour les retirer des prompts ; gardés le temps de l'écran
export function useReels() {
  const { fiches, dire } = useStudio(), [r, setR] = useState<Reels | null>(null);
  const ids = fiches.filter((f) => f.type === 'personnage' && !f.supprime_le).map((f) => f.id).join();
  useEffect(() => { let actif = true; Promise.all((ids ? ids.split(',') : []).map(async (id) => [id, (await api.prive(id))?.prenom_reel?.trim() ?? ''] as const)).then((l) => { if (actif) setR(Object.fromEntries(l.filter(([, n]) => n))); }).catch((e) => { if (actif) dire(traduire(e).message); }); return () => { actif = false; }; }, [ids, dire]);
  return r;
}
export function Copier({ texte }: { texte: string }) {
  const { dire } = useStudio(), [t, setT] = useState(texte);
  useEffect(() => setT(texte), [texte]);
  return <><textarea aria-label="Prompt" className="prompt" value={t} onChange={(e) => setT(e.target.value)} />
    <button className="fort" onClick={() => navigator.clipboard.writeText(t).then(() => dire('Prompt copié. Colle-le dans ChatGPT.'), () => dire('Copie impossible'))}>Copier le prompt</button></>;
}
export function CreerImage({ f }: { f: Fiche }) {
  const [ouvert, setOuvert] = useState(false);
  return ouvert ? <Choix f={f} /> : <button className="fort" onClick={() => setOuvert(true)}>Créer une image avec ChatGPT</button>;
}
function Choix({ f }: { f: Fiche }) {
  const { fiches, projet } = useStudio(), reels = useReels(), l = sortes(f), [s, setS] = useState(l[0].cle), sorte = l.find((x) => x.cle === s) ?? l[0];
  const style = projet.donnees.style_images || STYLE, texte = useMemo(() => reels ? prompt(f, sorte.cle, style, fiches, reels) : '', [f, sorte.cle, style, fiches, reels]);
  if (f.type === 'personnage' && !lookPret(f)) return <p className="alerte">Son look n’est pas encore décidé : il faut au moins ses cheveux et sa tenue. {f.donnees.categorie === 'Héros principal' ? <a href="#/looks">Imaginer les looks</a> : 'Remplis-les dans sa fiche.'}</p>;
  const la = f.type === 'personnage' || f.type === 'univers' ? [] : presents(f, fiches.filter((x) => x.type === 'personnage' && !x.supprime_le), reels ?? {}), sans = la.filter((p) => !lookPret(p));
  return <div className="creer">
    {l.length > 1 && <div className="sortes">{l.map((x) => <button key={x.cle} aria-pressed={x.cle === s} onClick={() => setS(x.cle)}>{x.nom}</button>)}</div>}
    {sorte.cle === 'planche' && <p>Commence par celle-ci. Elle sert de modèle pour toutes ses autres images. Pour garder le même dessin, joins dans ChatGPT la planche d’un héros déjà réussi.</p>}
    {sorte.joindre && f.type === 'personnage' && <p>Dans ChatGPT, joins d’abord sa planche de référence.</p>}
    {la.length > 0 && <p>Dans ChatGPT, joins d’abord les planches, dans cet ordre : {la.map((p) => p.titre).join(', ')}.</p>}
    {sans.length > 0 && <p className="alerte">Look à décider : {sans.map((p) => p.titre).join(', ')}.</p>}
    {reels ? <Copier texte={texte} /> : <p className="gris">Préparation…</p>}
    <p className="gris">Ensuite, ajoute l’image ici.</p></div>;
}
