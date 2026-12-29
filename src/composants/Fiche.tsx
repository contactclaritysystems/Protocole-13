import { Fragment, useEffect, useState, useRef } from 'react';
import { api, traduire } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import { nomChamp, STATUTS, TYPES, type Donnees, type Fiche, type Revision } from '../lib/types';
import { garderBrouillon, lireBrouillon } from '../lib/appareil';
import { AvisIA, useIA } from './Avis';
import { Fil } from './Fil';
import { Galerie, ImagePrivee, listeImages } from './Images';

interface Edition { titre: string; resume: string; statut: string; visibilite: string; parent_id: string | null; donnees: Donnees }
const extraire = (f: Fiche): Edition => ({ titre: f.titre, resume: f.resume, statut: f.statut, visibilite: f.visibilite, parent_id: f.parent_id, donnees: f.donnees });
const plat = (e: Partial<Edition>) => ({ titre: e.titre ?? '', resume: e.resume ?? '', statut: e.statut ?? '', visibilite: e.visibilite ?? '', parent_id: e.parent_id ?? '', ...(e.donnees ?? {}) }) as Record<string, string>;
type Brouillon = { version: number; e: Edition };

export function PageFiche({ id, depart }: { id: string; depart?: string }) {
  const { fiches } = useStudio();
  const f = fiches.find((x) => x.id === id);
  const { moi } = useStudio();
  const [onglet, setOnglet] = useState(depart === 'discussion' ? 'discussion' : 'fiche'), ia = useIA(), [edite, setEdite] = useState(() => !!lireBrouillon(moi, id));
  if (!f) return <section className="page"><h1>Fiche introuvable</h1><p>Elle n’existe pas dans ce projet.</p></section>;
  const T = TYPES[f.type], parent = fiches.find((x) => x.id === f.parent_id), enfants = fiches.filter((x) => x.parent_id === f.id && !x.supprime_le);
  const onglets = [['fiche', f.type === 'personnage' ? 'Dans le manga' : 'Fiche'], ...(f.type !== 'decision' && f.donnees.categorie !== 'Document source' ? [['images', listeImages(f).length ? `Images (${listeImages(f).length})` : 'Images']] : []), ...(f.type === 'personnage' || f.donnees.categorie === 'Document source' ? [['prive', f.type === 'personnage' ? 'Vraie vie' : 'Espace privé']] : []), ...(ia && !f.supprime_le && f.donnees.categorie !== 'Document source' ? [['avis', 'Avis IA']] : []), ['discussion', 'Discussion']];
  return <section className="page">
    <header className="tete"><a className="retour" aria-label="Retour" href={parent ? '#/fiche/' + parent.id : '#/liste/' + (T.parent ? 'saison' : f.type)} onClick={(e) => { if (history.state?.n > 0) { e.preventDefault(); history.back(); } }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7" /></svg></a>
    <h1>{f.donnees.numero && f.type !== 'decision' ? f.donnees.numero + '. ' : ''}{f.titre}</h1></header>
    <div className="onglets" role="tablist">{onglets.map(([c, n]) => <button key={c} role="tab" aria-selected={onglet === c} onClick={() => setOnglet(c)}>{n}</button>)}</div>
    {onglet === 'fiche' && <>{edite ? <Editeur key={f.id} f={f} fini={() => { setEdite(false); window.scrollTo(0, 0); }} /> : <Lecture f={f} modifier={() => { setEdite(true); window.scrollTo(0, 0); }} historique={() => { setOnglet('historique'); window.scrollTo(0, 0); }} />}{T.enfant && !edite && <div className="enfants"><h2>{TYPES[T.enfant].pluriel}</h2><Ajout type={T.enfant} parent={f.id} />{enfants.map((x) => <LienFiche key={x.id} f={x} />)}</div>}</>}
    {onglet === 'images' && <Galerie f={f} />}
    {onglet === 'prive' && <Prive f={f} />}
    {onglet === 'avis' && ia && <AvisIA f={f} />}
    {onglet === 'discussion' && <Fil entite={f.id} />}
    {onglet === 'historique' && <><button className="lien" onClick={() => setOnglet('fiche')}>Revenir à la fiche</button><Historique f={f} /></>}
  </section>;
}

// Les textes venus de la bible utilisent « * » pour leurs listes
export function Texte({ t }: { t: string }) {
  const blocs: (string | string[])[] = [];
  for (const l of t.split('\n')) { const x = l.trim(); if (!x) continue; if (/^[*•-] /.test(x)) { const d = blocs.at(-1); if (Array.isArray(d)) d.push(x.slice(2)); else blocs.push([x.slice(2)]); } else blocs.push(x); }
  return <div className="texte">{blocs.map((b, i) => Array.isArray(b) ? <ul key={i}>{b.map((y, j) => <li key={j}>{y}</li>)}</ul> : <p key={i}>{b}</p>)}</div>;
}

const SUITE: Record<string, [string, string]> = { idee: ['a_valider', 'Prête à valider'], a_verifier: ['a_valider', 'Prête à valider'], proposition: ['a_valider', 'Prête à valider'], discussion: ['a_valider', 'Prête à valider'], a_valider: ['valide', 'Valider'] };
function Lecture({ f, modifier, historique }: { f: Fiche; modifier: () => void; historique: () => void }) {
  const { poser, dire } = useStudio(), T = TYPES[f.type];
  const [sur, setSur] = useState(''), [occupe, setOccupe] = useState(false);
  const faire = async (g: () => Promise<Fiche>, mot: string) => { setOccupe(true); try { poser(await g()); dire(mot); } catch (x) { const e = traduire(x); if (e.code === 'CONFLIT') { try { poser(await api.fiche(f.id)); } catch { /* le message suffit */ } } dire(e.message); } setOccupe(false); setSur(''); };
  const suite = SUITE[f.statut], plein = T.champs.filter((c) => f.donnees[c.cle]?.trim() && c.cle !== 'numero'), courts = plein.filter((c) => !c.long && !c.groupe), longs = plein.filter((c) => c.long && !c.groupe && c.cle !== 'notes'), groupes = [...new Set(plein.flatMap((c) => c.groupe ?? []))], vides = T.champs.filter((c) => !f.donnees[c.cle]?.trim() && c.cle !== 'numero' && c.cle !== 'notes');
  return <article className="lecture">
    {f.donnees.portrait && <div className="grand-portrait"><ImagePrivee chemin={f.donnees.portrait} titre={f.titre} cadre={f.donnees.cadre} /></div>}
    <Statut s={f.statut} />
    {f.resume && !/\(propositions\)\. État :/.test(f.resume) && <p className="chapeau">{f.resume}</p>}
    {courts.length > 0 && <dl className="reperes">{courts.map((c) => <div key={c.cle}><dt>{c.nom}</dt><dd>{f.donnees[c.cle]}</dd></div>)}</dl>}
    {longs.map((c) => <section key={c.cle}><h2>{c.nom}</h2><Texte t={f.donnees[c.cle]} /></section>)}
    {groupes.map((g) => <section key={g} className="groupe"><h2>{g}</h2>{plein.filter((c) => c.groupe === g).map((c) => <div key={c.cle}><h3>{c.nom}</h3><Texte t={f.donnees[c.cle]} /></div>)}</section>)}
    {vides.length > 0 && <p className="gris">À remplir : {vides.map((c) => c.nom.toLowerCase()).join(', ')}.</p>}
    {f.donnees.notes?.trim() && <details className="notes-fiche"><summary>Notes</summary><Texte t={f.donnees.notes} /></details>}
    {!f.supprime_le && <div className="barre"><button className="fort" onClick={modifier}>Modifier</button>
      {suite && <button disabled={occupe} onClick={() => { if (suite[0] === 'valide' && sur !== 'v') { setSur('v'); return; } faire(() => api.modifier(f, { statut: suite[0] }), suite[0] === 'valide' ? 'Fiche validée' : 'Ajoutée à la liste « À valider »'); }}>{sur === 'v' ? 'Oui, on est d’accord tous les deux' : suite[1]}</button>}</div>}
    <div className="discret">{!f.supprime_le && <button className="lien" onClick={historique}>Historique</button>}
      {f.supprime_le ? <button className="fort" disabled={occupe} onClick={() => faire(() => api.corbeille(f, false), 'Fiche récupérée')}>Sortir de la corbeille</button>
        : <button className="lien" disabled={occupe} onClick={() => { if (sur !== 'c') { setSur('c'); return; } faire(() => api.corbeille(f, true), 'Mise à la corbeille'); }}>{sur === 'c' ? 'Confirmer la mise à la corbeille' : 'Mettre à la corbeille'}</button>}</div>
  </article>;
}

export function LienFiche({ f, statut = true }: { f: Fiche; statut?: boolean }) {
  return <a className="lien-fiche" href={'#/fiche/' + f.id}><strong>{f.donnees.numero ? f.donnees.numero + '. ' : ''}{f.titre}</strong>{statut && <Statut s={f.statut} />}{f.resume && <span className="gris deux">{f.resume}</span>}</a>;
}
export const Statut = ({ s }: { s: string }) => <span className={'statut ' + s}>{STATUTS[s]}</span>;

export function Ajout({ type, parent = null }: { type: string; parent?: string | null }) {
  const { projet, poser, dire } = useStudio();
  const [t, setT] = useState(''), [occupe, setOccupe] = useState(false);
  return <form className="ligne" onSubmit={async (e) => { e.preventDefault(); if (!t.trim() || occupe) return; setOccupe(true); try { poser(await api.creer(projet.id, type, { titre: t.trim(), parent_id: parent })); setT(''); dire('Fiche créée'); } catch (x) { dire(traduire(x).message); } setOccupe(false); }}>
    <input value={t} onChange={(e) => setT(e.target.value)} placeholder={TYPES[type].nouveau} aria-label={TYPES[type].nouveau} maxLength={300} /><button className="fort" disabled={occupe || !t.trim()}>Ajouter</button></form>;
}

function Editeur({ f, fini }: { f: Fiche; fini: () => void }) {
  const { fiches, poser, dire, nom, moi, projet } = useStudio();
  const T = TYPES[f.type];
  const [b, setB] = useState<Brouillon | null>(() => lireBrouillon<Brouillon>(moi, f.id));
  const [occupe, setOccupe] = useState(false);
  const base = extraire(f), e = b?.e ?? base, conflit = !!b && b.version !== f.version;
  const poserB = (n: Brouillon | null) => { setB(n); garderBrouillon(moi, f.id, n); };
  const change = (x: Partial<Edition>) => poserB({ version: b?.version ?? f.version, e: { ...e, ...x } });
  const enregistrer = async () => {
    setOccupe(true);
    try { poser(await api.modifier(f, { ...e, donnees: { ...f.donnees, ...e.donnees, images: f.donnees.images ?? '', portrait: f.donnees.portrait ?? '', cadre: f.donnees.cadre ?? '' } })); poserB(null); dire('Enregistré'); fini(); return; }
    catch (x) { const r = traduire(x); if (r.code === 'CONFLIT') { try { poser(await api.fiche(f.id)); } catch { /* le message suffit */ } } dire(r.message); }
    setOccupe(false);
  };
  if (conflit) {
    const a = plat(base), m = plat(e), diff = [...new Set([...Object.keys(a), ...Object.keys(m)])].filter((k) => !['images', 'portrait', 'cadre'].includes(k) && (a[k] ?? '') !== (m[k] ?? ''));
    const prendre = (k: string) => { const n: Edition = { ...e, donnees: { ...e.donnees } }; if (k in base) (n as unknown as Record<string, unknown>)[k] = (base as unknown as Record<string, unknown>)[k]; else n.donnees[k] = base.donnees[k] ?? ''; poserB({ ...b!, e: n }); };
    return <div className="conflit"><h2>Deux versions à départager</h2><p>{nom(f.modifie_par)} a enregistré cette fiche pendant que tu écrivais. Rien n’est perdu.</p>
      {diff.map((k) => <div key={k} className="compare"><h3>{nomChamp(f.type, k)}</h3><div><b>Version enregistrée</b><p>{a[k] || 'Vide'}</p></div><div className="moi"><b>Ton texte</b><p>{m[k] || 'Vide'}</p></div><button onClick={() => prendre(k)}>Prendre la version enregistrée</button></div>)}
      <div className="ligne"><button className="fort" onClick={() => poserB(diff.length ? { version: f.version, e } : null)}>{diff.length ? 'Garder mes textes restants' : 'Terminer'}</button><button onClick={() => { poserB(null); fini(); }}>Abandonner mon brouillon</button></div></div>;
  }
  const parents = T.parent ? fiches.filter((x) => x.type === T.parent && !x.supprime_le) : [];
  return <form className="champs" onSubmit={(x) => { x.preventDefault(); enregistrer(); }}>
    {f.type === 'personnage' && <p className="plein gris">Ici, c’est le héros inventé. Le véritable enfant se remplit dans « Vraie vie ».</p>}
    <label className="plein">{f.type === 'personnage' ? 'Nom dans le manga' : 'Titre'}<input required maxLength={300} value={e.titre} onChange={(x) => change({ titre: x.target.value })} /></label>
    <label>Statut<select value={e.statut} onChange={(x) => change({ statut: x.target.value })}>{Object.entries(STATUTS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
    {T.parent && <label>{TYPES[T.parent].nom}<select value={e.parent_id ?? ''} onChange={(x) => change({ parent_id: x.target.value || null })}><option value="">Aucun rattachement</option>{parents.map((x) => <option key={x.id} value={x.id}>{x.titre}</option>)}</select></label>}
    {f.type !== 'decision' && <label className="plein">Résumé<textarea rows={3} value={e.resume} onChange={(x) => change({ resume: x.target.value })} /></label>}
    {(f.type === 'decision' ? [...T.champs].sort((x, y) => +(y.cle === 'reponse') - +(x.cle === 'reponse')).filter((c) => c.cle !== 'numero') : T.champs).map((c, i, l) => { const v = e.donnees[c.cle] ?? '', maj = (t: string) => change({ donnees: { ...e.donnees, [c.cle]: t } });
      return <Fragment key={c.cle}>{c.groupe && c.groupe !== l[i - 1]?.groupe && <h2 className="plein">{c.groupe}</h2>}<label className={c.long ? 'plein' : ''}>{c.nom}{c.long ? <textarea rows={5} value={v} placeholder={c.cle === 'exemples' ? 'Une situation, ce qu’il ou elle fait, ce que ça change' : 'À définir'} onChange={(x) => maj(x.target.value)} /> : c.choix ? <select value={v} onChange={(x) => maj(x.target.value)}><option value="">À définir</option>{[...new Set([...c.choix, ...(projet.donnees[`choix_${f.type}_${c.cle}`]?.split('|') ?? []), ...(v ? [v] : [])])].map((o) => <option key={o}>{o}</option>)}</select> : <input value={v} placeholder="À définir" onChange={(x) => maj(x.target.value)} />}</label></Fragment>; })}
    <div className="barre plein coller"><button className="fort" disabled={!b || occupe}>Enregistrer</button><button type="button" onClick={() => { poserB(null); fini(); }}>{b ? 'Annuler mes changements' : 'Fermer'}</button></div>
  </form>;
}

// Informations réelles des enfants : jamais dans l'historique ni sur l'appareil ; envoyées à l'IA seulement par « Imaginer les héros », après relecture
export const REEL: [string, string, string][] = [['prenom_reel', 'Prénom réel', ''], ['age_reel', 'Âge réel', ''], ['personnalite_reelle', 'Personnalité de l’enfant', 'Son caractère, ses qualités, ses défauts'], ['passions_reelles', 'Passions et centres d’intérêt', 'Ce qu’il ou elle aime, ce qui l’occupe'], ['activites_reelles', 'Activités sportives et artistiques', 'Sport, danse, dessin, musique…'], ['famille_reelle', 'Relations familiales', 'Frères, sœurs, cousins, et comment ils s’entendent']];
// Écriture en cours par fiche : la page attend qu'elle finisse avant de relire
const ecritures = new Map<string, Promise<unknown>>();
function Prive({ f }: { f: Fiche }) {
  const { dire } = useStudio();
  const [d, setD] = useState<Donnees | null>(null), [lu, setLu] = useState<Donnees>({}), [autre, setAutre] = useState<Donnees>({}), [occupe, setOccupe] = useState(false), [rate, setRate] = useState(false);
  useEffect(() => { let actif = true; (ecritures.get(f.id) ?? Promise.resolve()).then(() => api.prive(f.id)).then((x) => { if (actif) { setLu(x ?? {}); setD(x ?? {}); } }).catch((x) => dire(traduire(x).message)); return () => { actif = false; }; }, [f.id, dire]);
  const changes = d ? REEL.map(([k]) => k).filter((k) => (d[k] ?? '') !== (lu[k] ?? '')) : [], conflit = Object.keys(autre).length > 0;
  // Relit avant d'écrire et n'enregistre que les champs modifiés : le travail de l'autre créateur est conservé
  const enregistrer = async () => {
    if (!d || !changes.length || ecritures.has(f.id)) return;
    setOccupe(true); setRate(false);
    const envoye = Object.fromEntries(changes.map((k) => [k, d[k] ?? '']));
    const p = (async () => {
      const recent = await api.prive(f.id), r = recent ?? {}, croises = changes.filter((k) => (r[k] ?? '') !== (lu[k] ?? '') && (r[k] ?? '') !== envoye[k]);
      if (croises.length) { setLu(r); setD((c) => ({ ...r, ...Object.fromEntries(changes.map((k) => [k, c?.[k] ?? ''])) })); setAutre(Object.fromEntries(croises.map((k) => [k, r[k] ?? '']))); dire('L’autre créateur a modifié le même champ. Compare, puis enregistre.'); return; }
      const n = { ...r, ...envoye }; await api.enregistrerPrive(f, n, !!recent); setLu(n); setAutre({});
      // Ce qui a été tapé pendant l'envoi reste à l'écran et partira juste après
      setD((c) => ({ ...n, ...Object.fromEntries(REEL.map(([k]) => k).filter((k) => c && (c[k] ?? '') !== (envoye[k] ?? lu[k] ?? '')).map((k) => [k, c![k] ?? ''])) }));
    })();
    ecritures.set(f.id, p.catch(() => {}));
    try { await p; } catch (x) { setRate(true); const e = traduire(x); dire(e.code === 'RESEAU' ? 'Pas de connexion. Reste sur cette page et réessaie.' : e.message); }
    ecritures.delete(f.id); setOccupe(false);
  };
  // Enregistre tout seul : peu après la frappe, et tout de suite si on quitte l'onglet ou l'application
  const dernier = useRef(enregistrer), attente = changes.length > 0 && !conflit && !rate && !occupe; dernier.current = async () => { if (changes.length && !conflit) await enregistrer(); };
  useEffect(() => { if (!attente) return; const t = setTimeout(() => dernier.current(), 700); return () => clearTimeout(t); }, [attente, d]);
  useEffect(() => { const g = () => { if (document.hidden) dernier.current(); }; document.addEventListener('visibilitychange', g); return () => { document.removeEventListener('visibilitychange', g); dernier.current(); }; }, []);
  if (!d) return <p className="attente">Ouverture…</p>;
  if (f.type !== 'personnage') return <><p className="gris">Visible par les deux créateurs seulement. Jamais transmis à une IA.</p><div className="document">{d.document || 'Aucun document.'}</div></>;
  return <form className="champs" onSubmit={(e) => { e.preventDefault(); enregistrer(); }}>
    <p className="plein gris">Le véritable enfant. Visible par vous deux seulement. L’IA ne reçoit que la personnalité, les passions et les activités, si vous lancez « Imaginer les héros ».</p>
    {REEL.map(([k, n, aide]) => { const court = !aide, maj = (t: string) => setD({ ...d, [k]: t });
      return <label key={k} className={court ? '' : 'plein'}>{n}{court ? <input autoComplete="off" name={'reel-' + k.length} value={d[k] ?? ''} onChange={(e) => maj(e.target.value)} /> : <textarea autoComplete="off" rows={3} placeholder={aide} value={d[k] ?? ''} onChange={(e) => maj(e.target.value)} />}
        {k in autre && <span className="alerte">Enregistré entre-temps par l’autre créateur : {autre[k] || 'vide'}</span>}</label>; })}
    <div className="barre plein coller">{(conflit || rate) && <button className="fort" disabled={occupe}>{conflit ? 'Garder mon texte' : 'Réessayer'}</button>}<span role="status" className={conflit || rate ? 'alerte' : 'gris'}>{conflit ? 'Pas encore enregistré' : rate ? 'Non enregistré' : changes.length || occupe ? 'Enregistrement…' : 'Enregistré automatiquement'}</span></div></form>;
}

// Les chemins de fichiers ne disent rien : on montre un nombre
const lisible = (k: string, v?: string) => !v ? (k === 'images' ? 'Aucune image' : 'Vide') : k === 'images' ? `${v.split('|').length} image(s)` : k === 'portrait' ? 'Une image de la galerie' : k === 'cadre' ? 'Recadré' : v;
const ACTIONS: Record<string, string> = { creation: 'Création', modification: 'Modification', restauration: 'Ancienne version rétablie', corbeille: 'Mise à la corbeille', sortie_corbeille: 'Sortie de la corbeille' };
function Historique({ f }: { f: Fiche }) {
  const { nom, poser, dire } = useStudio();
  const [l, setL] = useState<Revision[] | null>(null);
  useEffect(() => { api.revisions(f.id).then(setL).catch((x) => dire(traduire(x).message)); }, [f.id, f.version, dire]);
  if (!l) return <p className="attente">Lecture…</p>;
  return <ol className="historique">{l.map((r) => { const a = plat((r.avant ?? {}) as Partial<Edition>), p = plat(r.apres as Partial<Edition>);
    const diff = r.avant ? Object.keys({ ...a, ...p }).filter((k) => (a[k] ?? '') !== (p[k] ?? '')) : [];
    return <li key={r.id}><strong>Version {r.version}. {ACTIONS[r.action] ?? r.action}</strong><span className="gris">{nom(r.auteur)}, {quand(r.cree_le)}</span>
      {diff.map((k) => <div className="compare" key={k}><h3>{nomChamp(f.type, k)}</h3><div><b>Avant</b><p>{lisible(k, a[k])}</p></div><div className="moi"><b>Après</b><p>{lisible(k, p[k])}</p></div></div>)}
      {r.version !== f.version && <button onClick={async () => { const x = r.apres as unknown as Edition; try { poser(await api.modifier(f, { titre: x.titre, resume: x.resume, statut: x.statut, visibilite: x.visibilite, donnees: { ...x.donnees, images: [...new Set([...listeImages(f), ...(x.donnees.images ?? '').split('|').filter(Boolean)])].join('|'), portrait: f.donnees.portrait || x.donnees.portrait || '', cadre: (f.donnees.portrait ? f.donnees.cadre : x.donnees.cadre) || '' }, parent_id: x.parent_id }, 'restauration')); dire('Version ' + r.version + ' rétablie'); } catch (e) { dire(traduire(e).message); } }}>Rétablir cette version</button>}</li>; })}</ol>;
}
