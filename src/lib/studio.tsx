import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { garderLus, lireLus, type Lus } from './appareil';
import { api, sb, traduire } from './api';
import type { Fiche, Membre, Message, Projet } from './types';

interface Studio {
  moi: string; projet: Projet; membres: Membre[]; fiches: Fiche[]; enDirect: boolean;
  nom: (id: string | null) => string; poser: (f: Fiche) => void; relire: () => Promise<void>;
  nonLus: Record<string, number>; aLu: (discussion: string, jusque: string) => void;
  surMessage: (f: (m: Message | null) => void) => () => void; dire: (t: string) => void; majProjet: (p: Projet) => void;
}
const Ctx = createContext<Studio | null>(null);
export const useStudio = () => useContext(Ctx)!;

export function FournisseurStudio({ moi, projet: p0, membres, children }: { moi: string; projet: Projet; membres: Membre[]; children: ReactNode }) {
  const [projet, majProjet] = useState(p0);
  const [table, setTable] = useState<Map<string, Fiche> | null>(null);
  const [enDirect, setEnDirect] = useState(false);
  const [mot, setMot] = useState('');
  const derniere = useRef(''), ecoute = useRef(new Set<(m: Message | null) => void>()), minuterie = useRef(0);
  const dire = useCallback((t: string) => { setMot(t); clearTimeout(minuterie.current); minuterie.current = window.setTimeout(() => setMot(''), 4000); }, []);
  // Messages des autres pas encore vus, comptés par discussion
  const [lus, setLus] = useState<Lus | null>(() => lireLus(moi)), [recus, setRecus] = useState<Map<string, Omit<Message, 'texte'>>>(new Map()), lusRef = useRef(lus);
  const noter = useCallback((l: Lus) => { lusRef.current = l; garderLus(moi, l); setLus(l); }, [moi]);
  const compter = useCallback(async () => {
    try {
      if (!lusRef.current) { noter({ depuis: await api.dernierMessage(p0.id) }); return; } // première fois : tout est considéré comme vu
      const l = await api.messagesDesAutres(p0.id, moi, lusRef.current.depuis); setRecus(new Map(l.map((m) => [m.id, m])));
    } catch { /* le compteur attendra la prochaine lecture */ }
  }, [p0.id, moi, noter]);
  const aLu = useCallback((d: string, jusque: string) => { const l = lusRef.current ?? { depuis: '2000-01-01T00:00:00Z' }; if (+new Date(l[d] ?? l.depuis) < +new Date(jusque)) noter({ ...l, [d]: jusque }); }, [noter]);
  useEffect(() => { compter(); const f = (m: Message | null) => { if (!m) compter(); else if (m.auteur !== moi) setRecus((r) => new Map(r).set(m.id, m)); }; const e = ecoute.current; e.add(f); return () => { e.delete(f); }; }, [compter, moi]);
  const nonLus = useMemo(() => { const n: Record<string, number> = {}; if (lus) for (const m of recus.values()) if (+new Date(m.cree_le) > +new Date(lus[m.discussion_id] ?? lus.depuis)) n[m.discussion_id] = (n[m.discussion_id] ?? 0) + 1; return n; }, [lus, recus]);
  // Ne remplace jamais une fiche par une version plus ancienne
  const poserTout = useCallback((l: Fiche[]) => {
    setTable((t) => { const n = new Map(t ?? []); for (const f of l) if ((n.get(f.id)?.version ?? 0) <= f.version) n.set(f.id, f); return n; });
    for (const f of l) if (f.maj > derniere.current) derniere.current = f.maj;
  }, []);
  const relire = useCallback(async () => {
    const d = derniere.current && new Date(new Date(derniere.current).getTime() - 10000).toISOString();
    poserTout(await api.fiches(p0.id, d || undefined)); ecoute.current.forEach((f) => f(null));
  }, [p0.id, poserTout]);

  useEffect(() => {
    let actif = true, direct = false;
    const tenter = () => { if (actif && !document.hidden) relire().catch((e) => dire(traduire(e).message)); };
    tenter();
    const canal = sb.channel('projet-' + p0.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entites', filter: 'projet_id=eq.' + p0.id }, (x) => { if ((x.new as Fiche).id) poserTout([x.new as Fiche]); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'projet_id=eq.' + p0.id }, (x) => ecoute.current.forEach((f) => f(x.new as Message)))
      .subscribe((s) => { direct = s === 'SUBSCRIBED'; if (actif) setEnDirect(direct); if (direct) tenter(); });
    // Rattrapage au retour dans l'appli, et secours lent si le temps réel est coupé
    const retour = () => { if (!document.hidden) tenter(); };
    document.addEventListener('visibilitychange', retour); window.addEventListener('online', retour);
    const secours = setInterval(() => { if (!direct) tenter(); }, 20000);
    return () => { actif = false; clearInterval(secours); document.removeEventListener('visibilitychange', retour); window.removeEventListener('online', retour); sb.removeChannel(canal); };
  }, [p0.id, relire, poserTout, dire]);

  const valeur = useMemo<Studio | null>(() => table && ({
    moi, projet, membres, nonLus, aLu, enDirect, dire, relire, majProjet, poser: (f) => poserTout([f]),
    fiches: [...table.values()].sort((a, b) => a.ordre - b.ordre),
    nom: (id) => membres.find((m) => m.user_id === id)?.nom ?? 'Ancien membre',
    surMessage: (f) => { ecoute.current.add(f); return () => { ecoute.current.delete(f); }; },
  }), [table, moi, projet, membres, nonLus, aLu, enDirect, dire, relire, poserTout]);
  return <>{valeur ? <Ctx value={valeur}>{children}</Ctx> : <Ouverture />}<div className="mot" role="status">{mot && <span>{mot}</span>}</div></>;
}
export const Pastille = ({ n }: { n: number }) => n > 0 ? <b className="pastille" aria-label={`${n} message${n > 1 ? 's' : ''} non lu${n > 1 ? 's' : ''}`}>{n > 99 ? '99+' : n}</b> : null;
export const useNonLus = () => Object.values(useStudio().nonLus).reduce((a, b) => a + b, 0);
export const Ouverture = () => <div className="ouverture" role="status" aria-label="Ouverture du studio" />;
export const quand = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
