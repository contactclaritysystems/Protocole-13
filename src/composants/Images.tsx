import { useEffect, useState } from 'react';
import { garderBrouillon, lireBrouillon } from '../lib/appareil';
import { api, Erreur, traduire } from '../lib/api';
import { useStudio } from '../lib/studio';
import type { Fiche } from '../lib/types';
import { Recadrer, styleCadre } from './Recadrer';
import { CreerImage, PromptsGardes } from './Prompts';
import { Cadran, reduireImage } from './Affiche';

// Les images sont lues avec le compte connecté et gardées en mémoire le temps de la visite, jamais sur l'appareil
const lues = new Map<string, Promise<string>>();
export const oublierImages = () => { lues.forEach((p) => p.then((u) => URL.revokeObjectURL(u)).catch(() => {})); lues.clear(); };
function charger(chemin: string) {
  let p = lues.get(chemin);
  if (!p) { p = api.affiche(chemin).then((b) => URL.createObjectURL(b)); lues.set(chemin, p); p.catch(() => lues.delete(chemin)); }
  return p;
}
export function ImagePrivee({ chemin, titre, cadre }: { chemin: string; titre: string; cadre?: string }) {
  const [url, setUrl] = useState(''), [rate, setRate] = useState(false);
  useEffect(() => { let actif = true; setUrl(''); setRate(false); charger(chemin).then((u) => { if (actif) setUrl(u); }).catch(() => { if (actif) setRate(true); }); return () => { actif = false; }; }, [chemin]);
  return url ? <img src={url} alt={titre} style={styleCadre(cadre)} /> : <span className="vide">{rate ? 'Image indisponible' : ''}</span>;
}
export const Portrait = ({ f }: { f: Fiche }) => f.donnees.portrait ? <span className="portrait"><ImagePrivee chemin={f.donnees.portrait} titre="" cadre={f.donnees.cadre} /></span> : <Cadran lettre={f.titre[0]} />;
// Écrit quelques champs dans la fiche la plus récente, en une seule version ; l'ancien texte reste dans l'historique
export async function completerFiche(moi: string, f: Fiche, ajout: Record<string, string>) {
  for (let essai = 0; ; essai++) {
    const x = await api.fiche(f.id);
    if (x.statut === 'valide') throw new Erreur('VALIDE', 'Cette fiche est validée. Passe-la d’abord « En discussion ».');
    try {
      const n = await api.modifier(x, { donnees: { ...x.donnees, ...ajout } }), b = lireBrouillon<{ version: number; e: { donnees: Record<string, string> } }>(moi, f.id);
      if (b?.version === x.version) garderBrouillon(moi, f.id, { ...b, version: n.version, e: { ...b.e, donnees: { ...b.e.donnees, ...ajout } } });
      return n;
    } catch (e) { if ((e as Erreur).code !== 'CONFLIT' || essai > 3) throw e; }
  }
}
export const listeImages = (f: Fiche) => (f.donnees.images ?? '').split('|').filter(Boolean);

export function Galerie({ f }: { f: Fiche }) {
  const { poser, dire, moi } = useStudio();
  const [occupe, setOccupe] = useState(''), [grande, setGrande] = useState(''), [sur, setSur] = useState(''), [menu, setMenu] = useState(''), [aCadrer, setACadrer] = useState<{ chemin: string; url: string } | null>(null);
  const l = listeImages(f), portrait = f.donnees.portrait ?? '';
  // Part toujours de la fiche la plus récente, pour ne perdre aucun ajout de l'autre créateur
  const changer = async (quoi: (images: string[], portrait: string) => [string[], string, string?]) => {
    for (let essai = 0; ; essai++) {
      const x = await api.fiche(f.id), [images, por, cadre] = quoi(listeImages(x), x.donnees.portrait ?? '');
      try {
        const n = await api.modifier(x, { donnees: { ...x.donnees, images: images.join('|'), portrait: por, cadre: cadre ?? (por && por === x.donnees.portrait ? x.donnees.cadre ?? '' : '') } });
        const b = lireBrouillon<{ version: number }>(moi, f.id); if (b?.version === x.version) garderBrouillon(moi, f.id, { ...b, version: n.version });
        poser(n); return;
      } catch (e) { if ((e as Erreur).code !== 'CONFLIT' || essai > 3) throw e; }
    }
  };
  const faire = async (quoi: string, g: () => Promise<void>) => { setOccupe(quoi); try { await g(); } catch (e) { dire(e instanceof Error && !(e instanceof Erreur) ? e.message : traduire(e).message); } setOccupe(''); setSur(''); };
  const cadrer = (c: string) => faire('Un instant…', async () => { setACadrer({ chemin: c, url: await charger(c) }); });
  const ajouter = (fichiers: File[]) => faire('Envoi…', async () => {
    const ok: string[] = []; let rates = 0;
    for (const [i, x] of fichiers.entries()) { setOccupe(`Envoi ${i + 1} sur ${fichiers.length}…`); try { ok.push(await api.envoyerImage(f, await reduireImage(x))); } catch { rates++; } }
    if (ok.length) await changer((im, p) => [[...im, ...ok], p]);
    dire(rates ? `${ok.length} ajoutées, ${rates} en échec. Réessaie avec celles qui manquent.` : ok.length > 1 ? `${ok.length} images ajoutées` : 'Image ajoutée');
  });
  // L'image sort par la feuille de partage du téléphone, ou par un téléchargement sur ordinateur
  const sortir = (c: string, i: number) => faire('Un instant…', async () => {
    const x = new File([await api.affiche(c)], `image-${i + 1}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [x] })) { try { await navigator.share({ files: [x] }); } catch (e) { if ((e as Error).name !== 'AbortError') throw e; } return; }
    const u = URL.createObjectURL(x), a = document.createElement('a'); a.href = u; a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
  });
  return <div className="enfants">
    <CreerImage f={f} />
    <PromptsGardes cle={f.id} />
    <p className="gris">Dessins et créations seulement, pas de vraies photos des enfants.</p>
    <label className="choix-image"><span>{occupe || 'Ajouter des images'}</span><input type="file" multiple accept="image/*" disabled={!!occupe} onChange={(e) => { const x = [...(e.target.files ?? [])]; e.target.value = ''; if (x.length) ajouter(x); }} /></label>
    <div className="galerie">{l.map((c, i) => <figure key={c}>
      <button className="vue" aria-label={`Agrandir l’image ${i + 1}`} onClick={() => setGrande(c)}><ImagePrivee chemin={c} titre={`${f.titre}, image ${i + 1}`} /></button>
      {f.type === 'personnage' && c === portrait && <span className="etiquette">Portrait</span>}
      <button className="points" aria-label={`Options de l’image ${i + 1}`} aria-haspopup="menu" disabled={!!occupe} onClick={() => { setSur(''); setMenu(c); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg></button>
    </figure>)}</div>
    {menu && l.includes(menu) && <div className="feuille" onClick={() => setMenu('')} onKeyDown={(e) => { if (e.key === 'Escape') setMenu(''); }}><div role="menu" aria-label="Options de l’image" onClick={(e) => e.stopPropagation()}>
      {f.type === 'personnage' && <button role="menuitem" autoFocus onClick={() => { setMenu(''); cadrer(menu); }}>{menu === portrait ? 'Recadrer le portrait' : 'Choisir comme portrait'}</button>}
      <button role="menuitem" disabled={!!occupe} onClick={async () => { await sortir(menu, l.indexOf(menu)); setMenu(''); }}>Enregistrer l’image</button>
      <button role="menuitem" className="danger" disabled={!!occupe} onClick={() => { if (sur !== menu) { setSur(menu); return; } const c = menu; setMenu(''); faire('Un instant…', async () => { await changer((im, p) => [im.filter((x) => x !== c), p === c ? '' : p]); dire('Image retirée de la fiche'); }); }}>{sur === menu ? 'Confirmer le retrait' : 'Retirer de la fiche'}</button>
      <button role="menuitem" onClick={() => setMenu('')}>Annuler</button></div></div>}
    {!l.length && <p>Aucune image.</p>}
    {aCadrer && <Recadrer url={aCadrer.url} cadre={aCadrer.chemin === portrait ? f.donnees.cadre : undefined} occupe={!!occupe} annuler={() => setACadrer(null)} garder={(cadre) => faire('Un instant…', async () => { await changer((im) => [im, aCadrer.chemin, cadre]); setACadrer(null); dire('Portrait enregistré'); })} />}
    {grande && <button className="plein-ecran" aria-label="Fermer" autoFocus onClick={() => setGrande('')} onKeyDown={(e) => { if (e.key === 'Escape') setGrande(''); }}><ImagePrivee chemin={grande} titre={f.titre} /></button>}
  </div>;
}
