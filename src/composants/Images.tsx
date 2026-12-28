import { useEffect, useState } from 'react';
import { garderBrouillon, lireBrouillon } from '../lib/appareil';
import { api, Erreur, traduire } from '../lib/api';
import { useStudio } from '../lib/studio';
import type { Fiche } from '../lib/types';
import { Cadran, reduireImage } from './Affiche';

// Les images sont lues avec le compte connecté et gardées en mémoire le temps de la visite, jamais sur l'appareil
const lues = new Map<string, Promise<string>>();
export const oublierImages = () => { lues.forEach((p) => p.then((u) => URL.revokeObjectURL(u)).catch(() => {})); lues.clear(); };
function charger(chemin: string) {
  let p = lues.get(chemin);
  if (!p) { p = api.affiche(chemin).then((b) => URL.createObjectURL(b)); lues.set(chemin, p); p.catch(() => lues.delete(chemin)); }
  return p;
}
export function ImagePrivee({ chemin, titre }: { chemin: string; titre: string }) {
  const [url, setUrl] = useState(''), [rate, setRate] = useState(false);
  useEffect(() => { let actif = true; setUrl(''); setRate(false); charger(chemin).then((u) => { if (actif) setUrl(u); }).catch(() => { if (actif) setRate(true); }); return () => { actif = false; }; }, [chemin]);
  return url ? <img src={url} alt={titre} /> : <span className="vide">{rate ? 'Image indisponible' : ''}</span>;
}
export const Portrait = ({ f }: { f: Fiche }) => f.donnees.portrait ? <span className="portrait"><ImagePrivee chemin={f.donnees.portrait} titre="" /></span> : <Cadran lettre={f.titre[0]} />;
export const listeImages = (f: Fiche) => (f.donnees.images ?? '').split('|').filter(Boolean);

export function Galerie({ f }: { f: Fiche }) {
  const { poser, dire, moi } = useStudio();
  const [occupe, setOccupe] = useState(''), [grande, setGrande] = useState(''), [sur, setSur] = useState('');
  const l = listeImages(f), portrait = f.donnees.portrait ?? '';
  // Part toujours de la fiche la plus récente, pour ne perdre aucun ajout de l'autre créateur
  const changer = async (quoi: (images: string[], portrait: string) => [string[], string]) => {
    for (let essai = 0; ; essai++) {
      const x = await api.fiche(f.id), [images, por] = quoi(listeImages(x), x.donnees.portrait ?? '');
      try {
        const n = await api.modifier(x, { donnees: { ...x.donnees, images: images.join('|'), portrait: por } });
        const b = lireBrouillon<{ version: number }>(moi, f.id); if (b?.version === x.version) garderBrouillon(moi, f.id, { ...b, version: n.version });
        poser(n); return;
      } catch (e) { if ((e as Erreur).code !== 'CONFLIT' || essai > 3) throw e; }
    }
  };
  const faire = async (quoi: string, g: () => Promise<void>) => { setOccupe(quoi); try { await g(); } catch (e) { dire(e instanceof Error && !(e instanceof Erreur) ? e.message : traduire(e).message); } setOccupe(''); setSur(''); };
  const ajouter = (fichiers: File[]) => faire('Envoi…', async () => {
    const ok: string[] = []; let rates = 0;
    for (const [i, x] of fichiers.entries()) { setOccupe(`Envoi ${i + 1} sur ${fichiers.length}…`); try { ok.push(await api.envoyerImage(f, await reduireImage(x))); } catch { rates++; } }
    if (ok.length) await changer((im, p) => [[...im, ...ok], p]);
    dire(rates ? `${ok.length} ajoutées, ${rates} en échec. Réessaie avec celles qui manquent.` : ok.length > 1 ? `${ok.length} images ajoutées` : 'Image ajoutée');
  });
  return <div className="enfants">
    <p className="gris">Dessins et créations, visibles par les deux créateurs seulement. N’ajoute pas encore de vraies photos des enfants ici.</p>
    <label className="choix-image"><span>{occupe || 'Ajouter des images'}</span><input type="file" multiple accept="image/*" disabled={!!occupe} onChange={(e) => { const x = [...(e.target.files ?? [])]; e.target.value = ''; if (x.length) ajouter(x); }} /></label>
    <div className="galerie">{l.map((c, i) => <figure key={c}>
      <button className="vue" aria-label={`Agrandir l’image ${i + 1}`} onClick={() => setGrande(c)}><ImagePrivee chemin={c} titre={`${f.titre}, image ${i + 1}`} /></button>
      {c === portrait ? <strong>Portrait officiel</strong> : <button disabled={!!occupe} onClick={() => faire('Un instant…', async () => { await changer((im) => [im, c]); dire('Portrait choisi'); })}>Choisir comme portrait</button>}
      <button disabled={!!occupe} onClick={() => { if (sur !== c) { setSur(c); return; } faire('Un instant…', async () => { await changer((im, p) => [im.filter((x) => x !== c), p === c ? '' : p]); dire('Image retirée de la fiche'); }); }}>{sur === c ? 'Confirmer le retrait' : 'Retirer'}</button>
    </figure>)}</div>
    {!l.length && <p>Aucune image.</p>}
    {grande && <button className="plein-ecran" aria-label="Fermer" autoFocus onClick={() => setGrande('')} onKeyDown={(e) => { if (e.key === 'Escape') setGrande(''); }}><ImagePrivee chemin={grande} titre={f.titre} /></button>}
  </div>;
}
