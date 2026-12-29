import { useMemo, useState } from 'react';
import { REEL, Statut } from '../composants/Fiche';
import { completerFiche } from '../composants/Images';
import { lireBrouillon } from '../lib/appareil';
import { api, traduire } from '../lib/api';
import { useStudio } from '../lib/studio';
import { nomChamp, STATUTS, TYPES, type Donnees, type Fiche } from '../lib/types';

interface AImporter { type: string; titre: string; statut: string; resume: string; donnees: Donnees; prive?: Donnees }
interface Contenu { titre: string; projet: Donnees; fiches: AImporter[]; prompts: { fiche: string; nom: string; texte: string }[]; complements: { fiche: string; champs: Donnees; prive?: Donnees }[]; retirer?: { fiche: string; nom: string }[] }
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
  const prompts = j.prompts ?? [];
  if (!Array.isArray(prompts) || prompts.some((p) => !textes(p) || typeof p.fiche !== 'string' || !p.nom?.trim() || p.nom.length > 80 || !p.texte?.trim() || p.texte.length > 8000)) throw new Error('Un des prompts est illisible : rien n’a été importé.');
  const complements = j.complements ?? [], permis = new Set(TYPES.personnage.champs.map((c) => c.cle));
  if (!Array.isArray(complements) || complements.some((x) => typeof x?.fiche !== 'string' || !textes(x.champs) || Object.keys(x.champs).some((k) => !permis.has(k)) || (x.prive && (!textes(x.prive) || Object.keys(x.prive).some((k) => k !== 'activites_reelles' && !REEL.some(([r]) => r === k)))))) throw new Error('Un des textes est illisible : rien n’a été importé.');
  if (j.retirer && (!Array.isArray(j.retirer) || j.retirer.some((x) => !textes(x) || typeof x.fiche !== 'string' || typeof x.nom !== 'string'))) throw new Error('La liste des anciens prompts est illisible : rien n’a été importé.');
  return { titre: String(j.titre), projet: j.projet ?? {}, fiches: j.fiches, prompts, complements, retirer: j.retirer };
}

export function Importer() {
  const { projet, fiches, poser, dire, majProjet, moi } = useStudio();
  const [c, setC] = useState<Contenu | null>(null), [erreur, setErreur] = useState(''), [fait, setFait] = useState<number | null>(null), [bilan, setBilan] = useState('');
  const connues = useMemo(() => new Map(fiches.map((f) => [cle(f), f])), [fiches]);
  const nouvelles = c?.fiches.filter((f) => !connues.has(cle(f))).length ?? 0;
  const perso = (n: string) => fiches.find((f) => f.type === 'personnage' && !f.supprime_le && f.titre.trim().toLowerCase() === n.trim().toLowerCase());
  const perdus = [...new Set([...(c?.prompts ?? []), ...(c?.complements ?? [])].filter((p) => p.fiche && !perso(p.fiche)).map((p) => p.fiche))];
  // Grand ménage : montre les prompts déjà gardés, coche seulement les anciens connus et les corrections, et ne retire que ce qui reste coché
  const [choix, setChoix] = useState<Record<string, boolean>>({});
  const idPrompt = (n: string) => n ? perso(n)?.id : 'equipe';
  const anciens = !c?.retirer ? [] : Object.entries(projet.donnees).filter(([k]) => k.startsWith('prompt:')).flatMap(([k, v]) => {
    const id = k.split(':')[1]; let g: { nom: string; texte: string }; try { g = JSON.parse(v); } catch { return []; }
    if (!c.prompts.some((p) => idPrompt(p.fiche) === id) || c.prompts.some((p) => idPrompt(p.fiche) === id && p.nom === g.nom && p.texte === g.texte)) return [];
    return [{ k, ...g, qui: fiches.find((f) => f.id === id)?.titre ?? 'Équipe', coche: choix[k] ?? (/correction/i.test(g.nom) || c.retirer!.some((x) => x.nom === g.nom && idPrompt(x.fiche) === id)) }];
  }).sort((a, b) => a.qui.localeCompare(b.qui) || a.nom.localeCompare(b.nom));
  const aRetirer = anciens.filter((a) => a.coche);
  // Range chaque prompt dans sa fiche, sans doublon et sans toucher à ceux qui y sont déjà
  const ranger = async () => {
    const actuel = await api.projet(), deja = new Set(Object.entries(actuel?.donnees ?? {}).filter(([k]) => k.startsWith('prompt:')).flatMap(([k, v]) => { try { const g = JSON.parse(v); return [k.split(':')[1] + '|' + g.nom + '|' + g.texte]; } catch { return []; } }));
    const ajout: Record<string, string> = {}, base = Date.now();
    c!.prompts.forEach((p, i) => { const id = p.fiche ? perso(p.fiche)?.id : 'equipe'; if (id && !deja.has([id, p.nom, p.texte].join('|'))) ajout[`prompt:${id}:${crypto.randomUUID()}`] = JSON.stringify({ nom: p.nom, texte: p.texte, date: new Date(base - i).toISOString() }); });
    const n = Object.keys(ajout).length; if (n || aRetirer.length) majProjet(await api.reglerProjet(projet.id, { ...ajout, ...Object.fromEntries(aRetirer.map((a) => [a.k, null])) })); return n;
  };
  // Remplit seulement les cases vides, y compris celles d'un brouillon en cours : aucun texte existant n'est remplacé
  const completer = async () => {
    let cases = 0, gardees = 0, reelles = 0; const validees: string[] = [];
    for (const x of c!.complements) {
      const p = perso(x.fiche); if (!p) continue;
      if (x.prive) { const recent = await api.prive(p.id), v = Object.entries(x.prive).filter(([k, t]) => t.trim() && (!recent?.[k]?.trim() || /^à définir\.?$/i.test(recent[k].trim()))); if (v.length) { await api.enregistrerPrive(p, { ...recent, ...Object.fromEntries(v) }, !!recent); reelles += v.length; } }
      const f = await api.fiche(p.id), b = lireBrouillon<{ e: { donnees: Donnees } }>(moi, f.id)?.e.donnees ?? {}, vides = Object.entries(x.champs).filter(([k, v]) => v.trim() && !f.donnees[k]?.trim() && !b[k]?.trim());
      gardees += Object.keys(x.champs).length - vides.length; if (!vides.length) continue;
      if (f.statut === 'valide') { validees.push(f.titre); continue; }
      poser(await completerFiche(moi, f, Object.fromEntries(vides))); cases += vides.length;
    }
    return `${cases} cases remplies, ${gardees} déjà remplies laissées intactes.${reelles ? ` ${reelles} cases remplies dans « Vraie vie ».` : ''}${validees.length ? ` Fiche validée, non modifiée : ${validees.join(', ')}.` : ''}`;
  };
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
      const remplies = c.complements.length ? await completer() : '';
      const retires = aRetirer.length, ranges = c.prompts.length ? await ranger() : 0;
      setBilan([remplies, c.fiches.length > 0 && `${crees} fiches créées, ${gardees} déjà présentes laissées intactes, ${prives} espaces privés remplis.`, c.prompts.length > 0 && `${ranges} prompts rangés, ${c.prompts.length - ranges} déjà présents ou sans fiche.${retires ? ` ${retires} anciens retirés.` : ''}`].filter(Boolean).join(' ')); dire('Import terminé');
    } catch (e) { setErreur(`Import interrompu après ${crees} créations . ${traduire(e).code === 'RESEAU' ? 'Pas de connexion.' : traduire(e).message} Relance-le, il reprendra sans créer de doublon.`); }
    setFait(null);
  };
  return <section className="page"><h1>Importer</h1>
    <p>Tu verras un aperçu avant d’enregistrer. Un texte déjà écrit n’est jamais remplacé.</p>
    <label className="choix-image"><span>{c ? 'Choisir un autre fichier' : 'Choisir le fichier'}</span><input type="file" accept=".json,application/json" disabled={fait !== null} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErreur(''); setBilan(''); setC(null); try { const lu = lire(await f.text()); if (lu.retirer) { const p = await api.projet(); if (p) majProjet(p); } setChoix({}); setC(lu); } catch (x) { setErreur((x as Error).message); } }} /></label>
    {erreur && <p role="alert" className="alerte">{erreur}</p>}
    {bilan && <p role="status"><strong>{bilan}</strong></p>}
    {c && <><h2>{c.titre}</h2>{c.fiches.length > 0 && <p>{nouvelles} nouvelles fiches sur {c.fiches.length}. Toutes réservées aux créateurs.</p>}{perdus.length > 0 && <p className="alerte">Fiche introuvable : {perdus.join(', ')}. Son contenu ne sera pas rangé.</p>}
      {!bilan && <button className="fort" disabled={fait !== null} onClick={appliquer}>{fait !== null ? `Import ${fait} sur ${c.fiches.length}…` : nouvelles ? `Importer ${nouvelles} fiches` : c.complements.length ? `Compléter ${c.complements.length} fiches` : c.prompts.length ? `Ranger ${c.prompts.length} prompts${aRetirer.length ? ` et retirer ${aRetirer.length} anciens` : ''}` : 'Vérifier et compléter'}</button>}
      {!bilan && anciens.length > 0 && <div className="menage"><h2>Tes prompts actuels</h2><p>Ceux qui sont cochés seront retirés pour de bon. Décoche ceux que tu veux garder.</p>
        {anciens.map((a) => <label key={a.k}><input type="checkbox" checked={a.coche} disabled={fait !== null} onChange={(e) => setChoix({ ...choix, [a.k]: e.target.checked })} /><span><strong>{a.qui}</strong> {a.nom}</span></label>)}</div>}
      {c.retirer && c.prompts.length > 0 && <h2>Les bons prompts</h2>}
      {c.complements.map((x) => <details key={x.fiche} className="apercu"><summary><strong>{x.fiche}</strong><span className="gris">{Object.keys(x.champs).length} cases{x.prive ? `, ${Object.keys(x.prive).length} dans « Vraie vie »` : ''}</span></summary>{Object.entries(x.champs).map(([k, v]) => <div key={k}><b>{nomChamp('personnage', k)}</b><p className="texte-prompt">{v}</p></div>)}</details>)}
      {c.prompts.map((p, i) => <details key={i} className="apercu"><summary><strong>{p.nom}</strong><span className="gris">{p.fiche || 'Équipe'}</span></summary><p className="texte-prompt">{p.texte}</p></details>)}
      {Object.keys(TYPES).map((t) => { const l = c.fiches.filter((f) => f.type === t); return l.length ? <div key={t} className="enfants"><h2>{TYPES[t].pluriel}</h2>{l.map((f) => <details key={cle(f)} className="apercu"><summary><strong>{f.donnees.numero ? f.donnees.numero + '. ' : ''}{f.titre}</strong><Statut s={f.statut} /><span className="gris">{[f.donnees.categorie, connues.has(cle(f)) && 'Existe déjà', f.prive && 'Espace privé'].filter(Boolean).join(', ')}</span></summary>
        {f.resume && <p>{f.resume}</p>}{Object.entries(f.donnees).filter(([k]) => k !== 'categorie' && k !== 'numero').map(([k, v]) => <div key={k}><b>{nomChamp(t, k)}</b><p>{v}</p></div>)}</details>)}</div> : null; })}</>}
  </section>;
}
