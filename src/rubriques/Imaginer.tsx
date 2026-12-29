import { useCallback, useEffect, useMemo, useState } from 'react';
import { completerFiche } from '../composants/Images';
import { api, Erreur, traduire } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import { LOOK, type Creation, type Fiche, type HerosPropose } from '../lib/types';

type Mode = 'heros' | 'looks';
const CHAMPS: Record<Mode, [string, string][]> = { looks: LOOK.filter((c) => c.cle !== 'sexe').map((c) => [c.cle, c.nom]), heros: [['personnalite', 'Personnalité'], ['envie', 'Ce qu’il ou elle veut'], ['defaut', 'Défaut'], ['peur', 'Peur'], ['pouvoir', 'Pouvoir'], ['limite', 'Limite du pouvoir'], ['role', 'Rôle dans l’équipe'], ['replique', 'Réplique']] };
const dollars = (n: number) => n.toFixed(2).replace('.', ',') + ' $';
const recent = (c: Creation) => Date.now() - +new Date(c.cree_le) < 180000;

// Ce qui est déjà choisi pour le héros part avec, pour que l'IA ne propose pas autre chose
const DECIDE: [string, string][] = [['pouvoir', 'Pouvoir'], ['limite', 'Limite'], ['objet', 'Objet fétiche'], ['role', 'Rôle'], ['envie', 'Ce que veut le héros'], ['defaut', 'Défaut'], ['peur', 'Peur']];
// Prépare le texte à relire : ni prénom, ni âge, ni famille
function preparer(d: Record<string, string> | null, fiche: Record<string, string>, noms: [string, string][]) {
  const net = (t = '') => t.split(/relations connues/i)[0].trim(), dit = (t: string) => t && !/^à définir\.?$/i.test(t);
  const p = net(d?.personnalite_reelle), a = net(d?.passions_reelles), s = net(d?.activites_reelles);
  let t = [dit(p) && `Caractère :\n${p}`, dit(a) && `Aime :\n${a}`, dit(s) && `Activités :\n${s}`].filter(Boolean).join('\n\n');
  if (!t) return '';
  const decide = DECIDE.filter(([k]) => dit((fiche[k] ?? '').trim())).map(([k, n]) => `${n} : ${fiche[k].trim().replace(/\s*\n+\s*/g, ' ')}`).join('\n');
  if (decide) t += `\n\nDéjà choisi pour le héros, à garder :\n${decide}`;
  for (const [reel, heros] of noms) t = t.replace(new RegExp(`(?<!\\p{L})${reel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu'), heros);
  return t.replace(/\b\d{1,2} ?ans\b/giu, '[âge retiré]').slice(0, 3000);
}

export function Imaginer({ mode }: { mode: Mode }) {
  const { projet, fiches, nom, dire, poser, moi } = useStudio(), looks = mode === 'looks', titre = looks ? 'Imaginer les looks' : 'Imaginer les héros';
  const heros = useMemo(() => fiches.filter((f) => f.type === 'personnage' && !f.supprime_le && f.donnees.categorie === 'Héros principal'), [fiches]), ids = heros.map((f) => f.id).join();
  const [l, setL] = useState<Creation[] | null>(null), [textes, setTextes] = useState<Record<string, string> | null>(null), [envoi, setEnvoi] = useState(false), [ouvert, setOuvert] = useState(false);
  const lire = useCallback(() => api.listeCreations(projet.id, mode).then(setL).catch((e) => dire(traduire(e).message)), [projet.id, mode, dire]);
  useEffect(() => { lire(); }, [lire]);
  const attente = !!l?.some((c) => c.etat === 'en_cours' && recent(c)), derniere = l?.find((c) => c.etat === 'pret'), echec = l?.[0]?.etat === 'echec' ? l[0] : null;
  useEffect(() => { if (!attente) return; const t = setInterval(lire, 3000); return () => clearInterval(t); }, [attente, lire]);
  const flous = heros.filter((f) => !f.donnees.sexe), sansCaractere = heros.filter((f) => !f.donnees.pouvoir?.trim() && !f.donnees.defaut?.trim());
  const preciser = async (f: Fiche, sexe: string) => { try { poser(await completerFiche(moi, f, { sexe })); } catch (e) { dire(traduire(e).message); } };
  const demanderLooks = async () => { setEnvoi(true); try { await api.demanderHeros(projet.id, mode, heros.map((f) => ({ id: f.id }))); await lire(); } catch (e) { dire((e as Error).message); } setEnvoi(false); };
  const relire = async () => {
    try {
      const p = await Promise.all(heros.map(async (f) => [f, await api.prive(f.id)] as const)), noms = p.flatMap(([f, d]) => d?.prenom_reel?.trim() ? [[d.prenom_reel.trim(), f.titre] as [string, string]] : []);
      setTextes(Object.fromEntries(p.map(([f, d]) => [f.id, preparer(d, f.donnees, noms)]))); setOuvert(true);
    } catch (e) { dire(traduire(e).message); }
  };
  const prets = textes ? heros.filter((f) => textes[f.id]?.trim()) : [];
  const envoyer = async () => { setEnvoi(true); try { await api.demanderHeros(projet.id, mode, prets.map((f) => ({ id: f.id, texte: textes![f.id].trim() }))); setOuvert(false); setTextes(null); window.scrollTo(0, 0); await lire(); } catch (e) { dire((e as Error).message); } setEnvoi(false); };
  if (!ids) return <section className="page"><h1>{titre}</h1><p>Aucun personnage n’est classé « Héros principal ».</p></section>;
  return <section className="page"><h1>{titre}</h1>
    {!ouvert && <><p>{looks ? 'L’IA invente l’apparence des héros à partir de leurs fiches du manga. Elle ne reçoit rien de « Vraie vie ». Vous choisissez ce que vous gardez.' : 'L’IA s’inspire du vrai caractère des enfants pour proposer leur version manga. Vous choisissez ce que vous gardez.'}</p>
      {looks && sansCaractere.length > 0 && <p className="alerte">Choisissez d’abord le caractère de {sansCaractere.map((f) => f.titre).join(', ')} : le look en dépend. <a href="#/imaginer">Imaginer les héros</a></p>}
      {looks && flous.map((f) => <div key={f.id} className="fille-garcon"><strong>{f.titre}</strong>{['Fille', 'Garçon'].map((x) => <button key={x} onClick={() => preciser(f, x)}>{x}</button>)}</div>)}
      <button className="fort" disabled={attente || envoi || !l || (looks && (flous.length > 0 || sansCaractere.length > 0))} onClick={looks ? demanderLooks : relire}>{attente ? 'L’IA imagine, environ une minute…' : derniere ? 'Recommencer avec l’IA' : 'Commencer'}</button></>}
    {echec && !ouvert && <p className="alerte">{echec.contenu?.message ?? 'La demande a échoué.'}</p>}
    {ouvert && textes && <><h2>Relis avant d’envoyer</h2><p>De « Vraie vie », l’IA reçoit <strong>la personnalité, les passions et les activités</strong>. Du manga, elle reçoit ce que vous avez déjà choisi : pouvoir, limite, objet…</p><p><strong>Jamais envoyés :</strong> le prénom, l’âge réel et la famille.</p><p className="gris">Vérifie quand même les textes, et efface tout autre prénom, lien de famille, école, club ou ville.</p>
      {heros.map((f) => <label key={f.id} className="a-relire"><span><strong>{f.titre}</strong>{!textes[f.id]?.trim() && <span className="gris"> Rien à envoyer. Remplis d’abord « Vraie vie », ou écris ici.</span>}</span><textarea className="entier" rows={6} maxLength={3000} autoComplete="off" value={textes[f.id] ?? ''} onChange={(e) => setTextes({ ...textes, [f.id]: e.target.value })} /></label>)}
      {prets.length > 0 && prets.length < heros.length && <p className="alerte">L’équipe est incomplète : {heros.length - prets.length} héros sans texte ne seront pas imaginés.</p>}
      <div className="barre coller"><button className="fort" disabled={envoi || !prets.length} onClick={envoyer}>{envoi ? 'Envoi…' : `Envoyer ${prets.length} héros`}</button><button onClick={() => { setOuvert(false); setTextes(null); }}>Annuler</button></div></>}
    {!ouvert && derniere?.contenu && <><p className="gris">{quand(derniere.cree_le)}, demandé par {nom(derniere.auteur)}, {dollars(Number(derniere.cout))}</p>
      <h2>L’équipe</h2><p>{derniere.contenu.equipe}</p>
      {derniere.contenu.alertes?.length > 0 && <div className="alerte"><p>À régler</p><ul>{derniere.contenu.alertes.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
      {derniere.contenu.heros.map((h) => { const f = heros.find((x) => x.id === h.id); return f && <Proposition key={derniere.id + h.id} f={f} h={h} champs={CHAMPS[mode]} />; })}</>}
  </section>;
}

function Proposition({ f, h, champs }: { f: Fiche; h: HerosPropose; champs: [string, string][] }) {
  const { poser, dire, moi } = useStudio();
  const [t, setT] = useState<Record<string, string>>(() => Object.fromEntries(champs.map(([k]) => [k, h[k] ?? '']))), [garde, setGarde] = useState<string[]>([]), [occupe, setOccupe] = useState(false);
  const dedans = (k: string) => !!t[k].trim() && (f.donnees[k] ?? '').trim() === t[k].trim(), choix = garde.filter((k) => t[k].trim() && !dedans(k));
  const ajouter = async () => {
    setOccupe(true);
    try {
      poser(await completerFiche(moi, f, Object.fromEntries(choix.map((k) => [k, t[k].trim()])))); setGarde([]); dire(`Ajouté à la fiche de ${f.titre}`);
    } catch (e) { dire(e instanceof Erreur ? e.message : traduire(e).message); }
    setOccupe(false);
  };
  return <details className="rayon proposition"><summary><strong>{f.titre}</strong><span className="gris">{champs.filter(([k]) => dedans(k)).length} sur {champs.length} gardés</span></summary>
    <p className="gris">{h.pourquoi}</p>
    {champs.map(([k, n]) => { const ok = dedans(k), ancien = (f.donnees[k] ?? '').trim(); return <div key={k} className="choix"><label className="coche"><input type="checkbox" disabled={ok} checked={ok || garde.includes(k)} onChange={(e) => setGarde(e.target.checked ? [...garde, k] : garde.filter((x) => x !== k))} /><strong>{n}</strong>{ok && <span className="gris">dans la fiche</span>}</label>
      <textarea aria-label={`${n} de ${f.titre}`} rows={2} value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} />
      {!ok && ancien && <p className="gris">Remplacera : {ancien.length > 160 ? ancien.slice(0, 160) + '…' : ancien}</p>}</div>; })}
    <button className="fort" disabled={!choix.length || occupe} onClick={ajouter}>{choix.length ? `Ajouter ${choix.length} à la fiche` : 'Coche ce que vous gardez'}</button></details>;
}
