import { useCallback, useEffect, useState } from 'react';
import { api, traduire } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import type { Avis, Fiche } from '../lib/types';

const LISTES: ['pas_bien' | 'manque', string][] = [['pas_bien', 'Ce qui ne l’est pas'], ['manque', 'Ce qui manque']];
const dollars = (n: number) => n.toFixed(2).replace('.', ',') + ' $';

// L'écran n'existe que si la partie IA est installée dans la base : aucun faux bouton
let pret: Promise<boolean> | undefined;
export function useIA() {
  const [ok, setOk] = useState(false);
  useEffect(() => { let actif = true; (pret ??= api.iaInstallee()).then((x) => { if (!x) pret = undefined; if (actif) setOk(x); }); return () => { actif = false; }; }, []);
  return ok;
}

export function AvisIA({ f = null }: { f?: Fiche | null }) {
  const { projet, nom, dire } = useStudio();
  const [l, setL] = useState<Avis[] | null>(null), [q, setQ] = useState(''), [envoi, setEnvoi] = useState(false), [depense, setDepense] = useState<number | null>(null);
  const lire = useCallback(async () => { try { const [a, d] = await Promise.all([api.listeAvis(projet.id, f?.id ?? null), api.depenseIA(projet.id)]); setL(a); setDepense(d); } catch (e) { dire(traduire(e).message); } }, [projet.id, f?.id, dire]);
  useEffect(() => { lire(); }, [lire]);
  const attente = !!l?.some((a) => a.etat === 'en_cours' && Date.now() - +new Date(a.cree_le) < 180000);
  useEffect(() => { if (!attente) return; const t = setInterval(lire, 3000); return () => clearInterval(t); }, [attente, lire]);
  const demander = async () => { setEnvoi(true); try { await api.demanderAvis(projet.id, f?.id ?? null, q.trim()); setQ(''); await lire(); } catch (e) { dire((e as Error).message); } setEnvoi(false); };
  return <div className="enfants">
    <p className="gris">L’IA dit ce qui est bien, ce qui ne l’est pas et ce qui manque, avec des idées pour y remédier. Elle ne modifie jamais une fiche.</p>
    <label>Une question précise ? (facultatif)<textarea rows={2} maxLength={1000} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Exemple : est-ce que ça donne envie de voir la suite ?" /></label>
    <button className="fort" disabled={envoi || attente || !l} onClick={demander}>{attente || envoi ? 'Analyse en cours, un instant…' : f ? 'Demander un avis sur cette fiche' : 'Demander un avis sur tout le projet'}</button>
    <p className="gris">{f ? 'Envoyé : la version enregistrée de cette fiche et un extrait des autres.' : 'Envoyé : un extrait de toutes les fiches.'} Jamais envoyé : les vraies informations des enfants, les images et la discussion. Les prénoms réels enregistrés sont remplacés.{depense !== null && ` Dépensé ce mois-ci : ${dollars(depense)} sur ${dollars(Number(projet.plafond_ia_mensuel))}.`}</p>
    {l?.map((a, i) => <details key={a.id} className="avis" open={i === 0}><summary>{quand(a.cree_le)}, demandé par {nom(a.auteur)}{a.etat === 'pret' ? `, ${dollars(Number(a.cout))}` : ''}</summary><Contenu a={a} f={f} /></details>)}
    {l && !l.length && <p>Aucun avis pour l’instant.</p>}
  </div>;
}

function Contenu({ a, f }: { a: Avis; f: Fiche | null }) {
  const { dire } = useStudio(), c = a.contenu;
  const copier = (t: string) => navigator.clipboard.writeText(t).then(() => dire('Copié'), () => dire('Copie impossible'));
  if (a.etat === 'en_cours') return <p>{Date.now() - +new Date(a.cree_le) < 180000 ? 'Analyse en cours…' : 'Aucune réponse reçue. Tu peux redemander.'}</p>;
  if (a.etat === 'echec' || !c) return <p className="alerte">{c?.message ?? 'L’avis a échoué.'}</p>;
  return <>{a.question && <p className="gris">Question : {a.question}</p>}
    {f && a.version !== f.version && <p className="alerte">Cet avis porte sur la version {a.version}. La fiche en est à la version {f.version}.</p>}
    <p><strong>{c.verdict}</strong></p><p>Envie de regarder : <b>{c.note} sur 5</b></p>
    {!!c.bien?.length && <><h3>Ce qui est bien</h3><ul>{c.bien.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
    {LISTES.map(([k, n]) => c[k]?.length ? <div key={k}><h3>{n}</h3>{c[k].map((x, i) => <div key={i} className="point"><strong>{x.point}</strong>{!!x.idees?.length && <><p className="gris">{k === 'pas_bien' ? 'Idées pour le remplacer' : 'Idées pour le combler'}</p><ul>{x.idees.map((y, m) => <li key={m}>{y}</li>)}</ul><button onClick={() => copier(x.idees.join('\n'))}>Copier les idées</button></>}</div>)}</div> : null)}
    {c.a_faire && <><h3>À faire maintenant</h3><p>{c.a_faire}</p></>}
    {c.idee && <><h3>Son coup de cœur, à vous de décider</h3><p>{c.idee}</p><button onClick={() => copier(c.idee)}>Copier</button></>}</>;
}
