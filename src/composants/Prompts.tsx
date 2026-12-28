import { useEffect, useMemo, useState } from 'react';
import { api, traduire } from '../lib/api';
import { lookPret, presents, prompt, sortes, STYLE, type Reels } from '../lib/prompts';
import { quand, useStudio } from '../lib/studio';
import type { Fiche } from '../lib/types';

// Prénoms réels, lus seulement pour les retirer des prompts ; gardés le temps de l'écran
export function useReels() {
  const { fiches, dire } = useStudio(), [r, setR] = useState<Reels | null>(null);
  const ids = fiches.filter((f) => f.type === 'personnage' && !f.supprime_le).map((f) => f.id).join();
  useEffect(() => { let actif = true; Promise.all((ids ? ids.split(',') : []).map(async (id) => [id, (await api.prive(id))?.prenom_reel?.trim() ?? ''] as const)).then((l) => { if (actif) setR(Object.fromEntries(l.filter(([, n]) => n))); }).catch((e) => { if (actif) dire(traduire(e).message); }); return () => { actif = false; }; }, [ids, dire]);
  return r;
}
// Prompts gardés : rangés dans les réglages du projet, donc jamais envoyés à l'IA du studio, et présents dans la sauvegarde
interface Garde { nom: string; texte: string; date: string }
const lireGardes = (d: Record<string, string>, cle: string) => Object.entries(d).filter(([k]) => k.startsWith(`prompt:${cle}:`)).flatMap(([k, v]) => { try { return [{ k, ...JSON.parse(v) as Garde }]; } catch { return []; } }).sort((a, b) => b.date.localeCompare(a.date));
function useGarder() {
  const { projet, majProjet, dire } = useStudio(), [occupe, setOccupe] = useState(false);
  const ecrire = async (k: string, g: Omit<Garde, 'date'> | null, mot: string) => { setOccupe(true); let ok = false; try { majProjet(await api.reglerProjet(projet.id, { [k]: g && JSON.stringify({ ...g, date: new Date().toISOString() }) })); dire(mot); ok = true; } catch (e) { dire(traduire(e).message); } setOccupe(false); return ok; };
  return { occupe, ecrire, nouveau: (cle: string, nom: string, texte: string) => ecrire(`prompt:${cle}:${crypto.randomUUID()}`, { nom, texte }, 'Prompt gardé') };
}
export function PromptsGardes({ cle }: { cle: string }) {
  const { projet, majProjet, dire } = useStudio(), { occupe, nouveau } = useGarder(), [ajout, setAjout] = useState(false), [nom, setNom] = useState(''), [texte, setTexte] = useState('');
  // Montre aussi ce que l'autre créateur vient de garder
  useEffect(() => { let actif = true; api.projet().then((p) => { if (actif && p) majProjet(p); }).catch((e) => { if (actif) dire(traduire(e).message); }); return () => { actif = false; }; }, [majProjet, dire]);
  const l = lireGardes(projet.donnees, cle);
  return <details className="rayon"><summary><strong>Prompts gardés</strong><span className="gris">{l.length}</span></summary>
    {l.map((g) => <UnPrompt key={g.k + g.date} k={g.k} g={g} />)}
    {ajout ? <div className="creer"><input aria-label="Nom du prompt" placeholder="Nom : planche officielle, pouvoir…" maxLength={80} value={nom} onChange={(e) => setNom(e.target.value)} /><textarea aria-label="Prompt à garder" className="prompt" placeholder="Colle le prompt ici" maxLength={8000} value={texte} onChange={(e) => setTexte(e.target.value)} />
      <div className="barre"><button className="fort" disabled={occupe || !nom.trim() || !texte.trim()} onClick={async () => { if (await nouveau(cle, nom.trim(), texte.trim())) { setNom(''); setTexte(''); setAjout(false); } }}>Garder</button><button onClick={() => setAjout(false)}>Annuler</button></div></div>
      : <button onClick={() => setAjout(true)}>Coller un prompt</button>}
  </details>;
}
function UnPrompt({ k, g }: { k: string; g: Garde }) {
  const { dire } = useStudio(), { occupe, ecrire } = useGarder(), [t, setT] = useState(g.texte), [sur, setSur] = useState(false);
  return <details className="garde"><summary><strong>{g.nom}</strong><span className="gris">{quand(g.date)}</span></summary>
    <textarea aria-label={g.nom} className="prompt" maxLength={8000} value={t} onChange={(e) => setT(e.target.value)} />
    <div className="barre"><button className="fort" onClick={() => navigator.clipboard.writeText(t).then(() => dire('Prompt copié. Colle-le dans ChatGPT.'), () => dire('Copie impossible'))}>Copier</button>
      {t.trim() && t !== g.texte && <button disabled={occupe} onClick={() => ecrire(k, { nom: g.nom, texte: t.trim() }, 'Prompt modifié')}>Enregistrer</button>}
      <button disabled={occupe} onClick={() => sur ? ecrire(k, null, 'Prompt supprimé') : setSur(true)}>{sur ? 'Confirmer la suppression' : 'Supprimer'}</button></div></details>;
}
export function Copier({ texte, cle, nom }: { texte: string; cle: string; nom: string }) {
  const { dire } = useStudio(), { occupe, nouveau } = useGarder(), [t, setT] = useState(texte);
  useEffect(() => setT(texte), [texte]);
  return <><textarea aria-label="Prompt" className="prompt" value={t} onChange={(e) => setT(e.target.value)} />
    <button className="fort" onClick={() => navigator.clipboard.writeText(t).then(() => dire('Prompt copié. Colle-le dans ChatGPT.'), () => dire('Copie impossible'))}>Copier le prompt</button>
    <button disabled={occupe || !t.trim()} onClick={() => nouveau(cle, nom, t.trim())}>Garder ce prompt</button></>;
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
    {sorte.joindre && f.type === 'personnage' && <p>Dans ChatGPT, joins d’abord sa planche de référence{sorte.cle === 'pouvoir' ? ', puis la planche de pouvoir d’un héros déjà réussi, pour garder la même énergie' : ''}.</p>}
    {la.length > 0 && <p>Dans ChatGPT, joins d’abord les planches, dans cet ordre : {la.map((p) => p.titre).join(', ')}.</p>}
    {sorte.cle === 'pouvoir' && !f.donnees.pouvoir?.trim() && <p className="alerte">Son pouvoir n’est pas encore décrit dans sa fiche : l’image sera imprécise.</p>}
    {sans.length > 0 && <p className="alerte">Look à décider : {sans.map((p) => p.titre).join(', ')}.</p>}
    {reels ? <Copier texte={texte} cle={f.id} nom={sorte.nom} /> : <p className="gris">Préparation…</p>}
    <p className="gris">Ensuite, ajoute l’image ici.</p></div>;
}
