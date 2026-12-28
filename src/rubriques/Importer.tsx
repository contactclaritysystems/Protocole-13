import { useMemo, useState } from 'react';
import { Statut } from '../composants/Fiche';
import { api, traduire } from '../lib/api';
import { useStudio } from '../lib/studio';
import { nomChamp, STATUTS, TYPES, type Donnees, type Fiche } from '../lib/types';

interface AImporter { type: string; titre: string; statut: string; resume: string; donnees: Donnees; prive?: Donnees }
interface Contenu { titre: string; projet: Donnees; fiches: AImporter[] }
const cle = (f: { type: string; titre: string; donnees: Donnees }) => [f.type, f.type === 'video' && f.donnees.numero ? f.donnees.numero : f.titre.trim().toLowerCase()].join('|');
const textes = (o: unknown): o is Donnees => !!o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every((v) => typeof v === 'string');

function lire(t: string): Contenu {
  let j: Contenu & { format?: string };
  try { j = JSON.parse(t); } catch { throw new Error('Ce fichier n’est pas un import du studio.'); }
  if (j?.format !== 'protocole13-import' || !Array.isArray(j.fiches) || !textes(j.projet ?? {})) throw new Error('Ce fichier n’est pas un import du studio.');
  const vus = new Set<string>();
  j.fiches.forEach((f, i) => {
    if (!TYPES[f.type] || TYPES[f.type].parent || !f.titre?.trim() || f.titre.length > 300 || !STATUTS[f.statut] || typeof f.resume !== 'string' || !textes(f.donnees) || (f.prive && !textes(f.prive)) || vus.has(cle(f))) throw new Error(`Fiche ${i + 1} illisible ou en double : rien n’a été importé.`);
    vus.add(cle(f));
  });
  return { titre: String(j.titre), projet: j.projet ?? {}, fiches: j.fiches };
}

export function Importer() {
  const { projet, fiches, poser, dire, majProjet } = useStudio();
  const [c, setC] = useState<Contenu | null>(null), [erreur, setErreur] = useState(''), [fait, setFait] = useState<number | null>(null), [bilan, setBilan] = useState('');
  const connues = useMemo(() => new Map(fiches.map((f) => [cle(f), f])), [fiches]);
  const nouvelles = c?.fiches.filter((f) => !connues.has(cle(f))).length ?? 0;
  const appliquer = async () => {
    if (!c) return;
    setErreur(''); setBilan(''); setFait(0);
    let crees = 0, prives = 0, gardees = 0;
    const presentes = new Map(connues);
    try {
      for (const [i, x] of c.fiches.entries()) {
        let f: Fiche | undefined = presentes.get(cle(x));
        if (f) gardees++;
        else { f = await api.creer(projet.id, x.type, { titre: x.titre.trim(), resume: x.resume, donnees: x.donnees, statut: x.statut }); presentes.set(cle(x), f); poser(f); crees++; }
        // L'espace privé n'est rempli que s'il est vide : rien n'est jamais remplacé
        if (x.prive && !(await api.prive(f.id))) { await api.enregistrerPrive(f, x.prive, false); prives++; }
        setFait(i + 1);
      }
      if (Object.keys(c.projet).some((k) => !(k in projet.donnees))) majProjet(await api.completerProjet(projet.id, c.projet));
      setBilan(`${crees} fiches créées, ${gardees} déjà présentes laissées intactes, ${prives} espaces privés remplis.`); dire('Import terminé');
    } catch (e) { setErreur(`Import interrompu après ${crees} créations . ${traduire(e).code === 'RESEAU' ? 'Pas de connexion.' : traduire(e).message} Relance-le, il reprendra sans créer de doublon.`); }
    setFait(null);
  };
  return <section className="page"><h1>Importer</h1>
    <p>Choisis un fichier d’import. Rien n’est enregistré avant ton accord, et une fiche qui existe déjà n’est jamais modifiée.</p>
    <label className="choix-image"><span>{c ? 'Choisir un autre fichier' : 'Choisir le fichier'}</span><input type="file" accept=".json,application/json" disabled={fait !== null} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErreur(''); setBilan(''); setC(null); try { setC(lire(await f.text())); } catch (x) { setErreur((x as Error).message); } }} /></label>
    {erreur && <p role="alert" className="alerte">{erreur}</p>}
    {bilan && <p role="status"><strong>{bilan}</strong></p>}
    {c && <><h2>{c.titre}</h2><p>{nouvelles} nouvelles fiches sur {c.fiches.length}. Toutes réservées aux créateurs.</p>
      {!bilan && <button className="fort" disabled={fait !== null} onClick={appliquer}>{fait !== null ? `Import ${fait} sur ${c.fiches.length}…` : nouvelles ? `Importer ${nouvelles} fiches` : 'Vérifier et compléter'}</button>}
      {Object.keys(TYPES).map((t) => { const l = c.fiches.filter((f) => f.type === t); return l.length ? <div key={t} className="enfants"><h2>{TYPES[t].pluriel}</h2>{l.map((f) => <details key={cle(f)} className="apercu"><summary><strong>{f.donnees.numero ? f.donnees.numero + '. ' : ''}{f.titre}</strong><Statut s={f.statut} /><span className="gris">{[f.donnees.categorie, connues.has(cle(f)) && 'Existe déjà', f.prive && 'Espace privé'].filter(Boolean).join(', ')}</span></summary>
        {f.resume && <p>{f.resume}</p>}{Object.entries(f.donnees).filter(([k]) => k !== 'categorie' && k !== 'numero').map(([k, v]) => <div key={k}><b>{nomChamp(t, k)}</b><p>{v}</p></div>)}</details>)}</div> : null; })}</>}
  </section>;
}
