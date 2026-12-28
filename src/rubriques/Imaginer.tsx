import { useCallback, useEffect, useMemo, useState } from 'react';
import { garderBrouillon, lireBrouillon } from '../lib/appareil';
import { api, Erreur, traduire } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import type { Creation, Fiche, HerosPropose } from '../lib/types';

const CHAMPS: [keyof HerosPropose, string][] = [['personnalite', 'Personnalité'], ['envie', 'Ce qu’il ou elle veut'], ['defaut', 'Défaut'], ['peur', 'Peur'], ['pouvoir', 'Pouvoir'], ['limite', 'Limite du pouvoir'], ['role', 'Rôle dans l’équipe'], ['replique', 'Réplique']];
const dollars = (n: number) => n.toFixed(2).replace('.', ',') + ' $';
const recent = (c: Creation) => Date.now() - +new Date(c.cree_le) < 180000;

// Prépare le texte à relire : ni prénom, ni âge, ni famille
function preparer(d: Record<string, string> | null, noms: [string, string][]) {
  const net = (t = '') => t.split(/relations connues/i)[0].trim(), dit = (t: string) => t && !/^à définir\.?$/i.test(t);
  const p = net(d?.personnalite_reelle), a = net(d?.passions_reelles), s = net(d?.activites_reelles);
  let t = [dit(p) && `Caractère :\n${p}`, dit(a) && `Aime :\n${a}`, dit(s) && `Activités :\n${s}`].filter(Boolean).join('\n\n');
  for (const [reel, heros] of noms) t = t.replace(new RegExp(`(?<!\\p{L})${reel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu'), heros);
  return t.replace(/\b\d{1,2} ?ans\b/giu, '[âge retiré]').slice(0, 3000);
}

export function Imaginer() {
  const { projet, fiches, nom, dire } = useStudio();
  const heros = useMemo(() => fiches.filter((f) => f.type === 'personnage' && !f.supprime_le && f.donnees.categorie === 'Héros principal'), [fiches]), ids = heros.map((f) => f.id).join();
  const [l, setL] = useState<Creation[] | null>(null), [textes, setTextes] = useState<Record<string, string> | null>(null), [envoi, setEnvoi] = useState(false), [ouvert, setOuvert] = useState(false);
  const lire = useCallback(() => api.listeCreations(projet.id).then(setL).catch((e) => dire(traduire(e).message)), [projet.id, dire]);
  useEffect(() => { lire(); }, [lire]);
  const attente = !!l?.some((c) => c.etat === 'en_cours' && recent(c)), derniere = l?.find((c) => c.etat === 'pret'), echec = l?.[0]?.etat === 'echec' ? l[0] : null;
  useEffect(() => { if (!attente) return; const t = setInterval(lire, 3000); return () => clearInterval(t); }, [attente, lire]);
  const relire = async () => {
    try {
      const p = await Promise.all(heros.map(async (f) => [f, await api.prive(f.id)] as const)), noms = p.flatMap(([f, d]) => d?.prenom_reel?.trim() ? [[d.prenom_reel.trim(), f.titre] as [string, string]] : []);
      setTextes(Object.fromEntries(p.map(([f, d]) => [f.id, preparer(d, noms)]))); setOuvert(true);
    } catch (e) { dire(traduire(e).message); }
  };
  const prets = textes ? heros.filter((f) => textes[f.id]?.trim()) : [];
  const envoyer = async () => { setEnvoi(true); try { await api.demanderHeros(projet.id, prets.map((f) => ({ id: f.id, texte: textes![f.id].trim() }))); setOuvert(false); setTextes(null); window.scrollTo(0, 0); await lire(); } catch (e) { dire((e as Error).message); } setEnvoi(false); };
  if (!ids) return <section className="page"><h1>Imaginer les héros</h1><p>Aucun personnage n’est classé « Héros principal ».</p></section>;
  return <section className="page"><h1>Imaginer les héros</h1>
    {!ouvert && <><p>L’IA s’inspire du vrai caractère des enfants pour proposer leur version manga. Vous choisissez ce que vous gardez.</p>
      <button className="fort" disabled={attente || !l} onClick={relire}>{attente ? 'L’IA imagine les héros, environ une minute…' : derniere ? 'Recommencer avec l’IA' : 'Commencer'}</button></>}
    {echec && !ouvert && <p className="alerte">{echec.contenu?.message ?? 'La demande a échoué.'}</p>}
    {ouvert && textes && <><h2>Relis avant d’envoyer</h2><p>Voici tout ce qui partira sur les enfants. Les prénoms et âges que le studio connaît sont retirés. Vérifie quand même, et efface tout autre prénom, lien de famille, école, club ou ville.</p>
      {heros.map((f) => <label key={f.id} className="a-relire"><span><strong>{f.titre}</strong>{!textes[f.id]?.trim() && <span className="gris"> Rien à envoyer. Remplis d’abord « Vraie vie », ou écris ici.</span>}</span><textarea rows={3} maxLength={3000} autoComplete="off" value={textes[f.id] ?? ''} onChange={(e) => setTextes({ ...textes, [f.id]: e.target.value })} /></label>)}
      {prets.length > 0 && prets.length < heros.length && <p className="alerte">L’équipe est incomplète : {heros.length - prets.length} héros sans texte ne seront pas imaginés.</p>}
      <div className="barre coller"><button className="fort" disabled={envoi || !prets.length} onClick={envoyer}>{envoi ? 'Envoi…' : `Envoyer ${prets.length} héros`}</button><button onClick={() => { setOuvert(false); setTextes(null); }}>Annuler</button></div></>}
    {!ouvert && derniere?.contenu && <><p className="gris">{quand(derniere.cree_le)}, demandé par {nom(derniere.auteur)}, {dollars(Number(derniere.cout))}</p>
      <h2>L’équipe</h2><p>{derniere.contenu.equipe}</p>
      {derniere.contenu.alertes?.length > 0 && <div className="alerte"><p>À régler</p><ul>{derniere.contenu.alertes.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
      {derniere.contenu.heros.map((h) => { const f = heros.find((x) => x.id === h.id); return f && <Proposition key={derniere.id + h.id} f={f} h={h} />; })}</>}
  </section>;
}

function Proposition({ f, h }: { f: Fiche; h: HerosPropose }) {
  const { poser, dire, moi } = useStudio();
  const [t, setT] = useState<Record<string, string>>(() => Object.fromEntries(CHAMPS.map(([k]) => [k, h[k] ?? '']))), [garde, setGarde] = useState<string[]>([]), [occupe, setOccupe] = useState(false);
  const dedans = (k: string) => !!t[k].trim() && (f.donnees[k] ?? '').trim() === t[k].trim(), choix = garde.filter((k) => t[k].trim() && !dedans(k));
  const ajouter = async () => {
    setOccupe(true);
    try {
      for (let essai = 0; ; essai++) {
        // Repart de la fiche la plus récente ; l'ancien texte reste dans l'historique
        const x = await api.fiche(f.id);
        if (x.statut === 'valide') { poser(x); throw new Erreur('VALIDE', 'Cette fiche est validée. Passe-la d’abord « En discussion ».'); }
        try {
          const n = await api.modifier(x, { donnees: { ...x.donnees, ...Object.fromEntries(choix.map((k) => [k, t[k].trim()])) } });
          const b = lireBrouillon<{ version: number; e: { donnees: Record<string, string> } }>(moi, f.id);
          if (b?.version === x.version) garderBrouillon(moi, f.id, { ...b, version: n.version, e: { ...b.e, donnees: { ...b.e.donnees, ...Object.fromEntries(choix.map((k) => [k, t[k].trim()])) } } });
          poser(n); setGarde([]); dire(`Ajouté à la fiche de ${f.titre}`); break;
        } catch (e) { if ((e as Erreur).code !== 'CONFLIT' || essai > 3) throw e; }
      }
    } catch (e) { dire(e instanceof Erreur ? e.message : traduire(e).message); }
    setOccupe(false);
  };
  return <details className="rayon proposition"><summary><strong>{f.titre}</strong><span className="gris">{CHAMPS.filter(([k]) => dedans(k)).length} sur {CHAMPS.length} gardés</span></summary>
    <p className="gris">{h.pourquoi}</p>
    {CHAMPS.map(([k, n]) => { const ok = dedans(k), ancien = (f.donnees[k] ?? '').trim(); return <div key={k} className="choix"><label className="coche"><input type="checkbox" disabled={ok} checked={ok || garde.includes(k)} onChange={(e) => setGarde(e.target.checked ? [...garde, k] : garde.filter((x) => x !== k))} /><strong>{n}</strong>{ok && <span className="gris">dans la fiche</span>}</label>
      <textarea aria-label={`${n} de ${f.titre}`} rows={2} value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} />
      {!ok && ancien && <p className="gris">Remplacera : {ancien.length > 160 ? ancien.slice(0, 160) + '…' : ancien}</p>}</div>; })}
    <button className="fort" disabled={!choix.length || occupe} onClick={ajouter}>{choix.length ? `Ajouter ${choix.length} à la fiche` : 'Coche ce que vous gardez'}</button></details>;
}
