import { useCallback, useEffect, useRef, useState } from 'react';
import { api, traduire } from '../lib/api';
import { quand, useStudio } from '../lib/studio';
import type { Message } from '../lib/types';

export function Fil({ entite }: { entite: string | null }) {
  const { projet, moi, nom, surMessage, dire, aLu } = useStudio();
  const [d, setD] = useState<string | null>(null), [l, setL] = useState<Message[]>([]), [t, setT] = useState(''), [occupe, setOccupe] = useState(false), [fini, setFini] = useState(false);
  const bas = useRef<HTMLDivElement>(null), envoi = useRef('');
  const fusion = useCallback((x: Message[]) => setL((p) => { const m = new Map(p.map((y) => [y.id, y])); x.forEach((y) => m.set(y.id, y)); return [...m.values()].sort((a, b) => a.cree_le.localeCompare(b.cree_le)); }), []);
  useEffect(() => {
    let actif = true, id = '';
    const lire = () => id && api.messages(id).then((x) => { if (actif) fusion(x); }).catch((e) => dire(traduire(e).message));
    api.discussion(projet.id, entite).then((x) => { if (!actif) return; id = x; setD(x); return api.messages(x).then((y) => { if (actif) { fusion(y); setFini(y.length < 60); } }); }).catch((e) => dire(traduire(e).message));
    const stop = surMessage((m) => { if (!m) lire(); else if (m.discussion_id === id) fusion([m]); });
    return () => { actif = false; stop(); };
  }, [projet.id, entite, surMessage, fusion, dire]);
  const dernier = l.at(-1)?.id;
  useEffect(() => { bas.current?.scrollIntoView({ block: 'end' }); }, [dernier]);
  // Lu seulement si l'écran est vraiment affiché
  const recu = l.filter((m) => m.auteur !== moi).at(-1)?.cree_le;
  useEffect(() => { if (!d || !recu) return; const f = () => { if (!document.hidden) aLu(d, recu); }; f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [d, recu, aLu]);
  const envoyer = async () => {
    if (!d || !t.trim() || occupe) return; setOccupe(true);
    envoi.current ||= crypto.randomUUID(); // même identifiant si on réessaie : pas de doublon
    try { await api.envoyer(projet.id, d, moi, envoi.current, t.trim()); fusion([{ id: envoi.current, discussion_id: d, auteur: moi, texte: t.trim(), cree_le: new Date().toISOString() }]); envoi.current = ''; setT(''); }
    catch (e) { dire(traduire(e).message); }
    setOccupe(false);
  };
  return <div className="fil"><div className="messages">
    {!fini && l.length >= 60 && d && <button onClick={() => api.messages(d, l[0].cree_le).then((x) => { fusion(x); setFini(x.length < 60); }).catch((e) => dire(traduire(e).message))}>Messages plus anciens</button>}
    {d && !l.length && <p className="gris">Aucun message. Écris le premier.</p>}
    {l.map((m) => <div key={m.id} className={m.auteur === moi ? 'bulle moi' : 'bulle'}><small>{nom(m.auteur)}, {quand(m.cree_le)}</small><p>{m.texte}</p></div>)}<div ref={bas} /></div>
    <form className="ligne ecrire" onSubmit={(e) => { e.preventDefault(); envoyer(); }}><textarea rows={2} value={t} maxLength={10000} onChange={(e) => setT(e.target.value)} placeholder="Écrire un message" aria-label="Message" /><button className="fort" disabled={!d || occupe || !t.trim()}>Envoyer</button></form></div>;
}
