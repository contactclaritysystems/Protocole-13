import { createClient } from '@supabase/supabase-js';
import { SUPABASE_CLE_PUBLIQUE, SUPABASE_URL } from '../config';
import type { Avis, Creation, Fiche, Membre, Message, Projet, Revision } from './types';

export const configure = SUPABASE_URL.startsWith('http');
export const sb = createClient(configure ? SUPABASE_URL : 'https://a-remplir.invalid', SUPABASE_CLE_PUBLIQUE);

const ERREURS: Record<string, string> = {
  CONFLIT: 'Cette fiche vient d’être modifiée par l’autre créateur.',
  CONTIENT_DES_FICHES: 'Cette fiche en contient d’autres. Déplace-les ou mets-les d’abord à la corbeille.',
  PARENT_CORBEILLE: 'La fiche qui la contient est à la corbeille. Récupère-la d’abord.',
  PARENT_INVALIDE: 'Ce rattachement n’est pas possible.', ACCES_REFUSE: 'Accès refusé.',
  PROJET_NON_VIDE: 'La restauration n’est possible que dans un projet vide, pour ne rien écraser.',
  FORMAT_INCONNU: 'Ce fichier n’est pas une sauvegarde du studio.', VERSION_TROP_RECENTE: 'Cette sauvegarde vient d’une version plus récente du studio.',
};
export class Erreur extends Error { constructor(public code: string, message: string) { super(message); } }
export function traduire(e: unknown): Erreur {
  if (e instanceof Erreur) return e;
  const m = String((e as { message?: string })?.message ?? e);
  const code = Object.keys(ERREURS).find((k) => m.includes(k));
  if (code) return new Erreur(code, ERREURS[code]);
  if (/fetch|network|load failed/i.test(m)) return new Erreur('RESEAU', 'Pas de connexion. Ton texte est gardé sur cet appareil.');
  return new Erreur('AUTRE', 'Une erreur est survenue : ' + m);
}
type Reponse<T> = { data: T | null; error: unknown };
async function ok<T>(p: PromiseLike<Reponse<T>>): Promise<T> { const { data, error } = await p; if (error) throw traduire(error); return data as T; }

// Lit toutes les pages : Supabase renvoie 1000 lignes au plus à la fois
async function tout<T>(page: (de: number, a: number) => PromiseLike<Reponse<T[]>>): Promise<T[]> {
  const r: T[] = [];
  for (let i = 0; ; i += 1000) { const l = await ok(page(i, i + 999)); r.push(...l); if (l.length < 1000) return r; }
}

export const api = {
  projet: async () => (await ok<Projet[]>(sb.from('projets').select('*').order('cree_le').limit(1)))[0] ?? null,
  membres: (p: string) => ok<Membre[]>(sb.from('membres').select('*').eq('projet_id', p)),
  fiches: (p: string, depuis?: string) => tout<Fiche>((a, b) => { let q = sb.from('entites').select('*').eq('projet_id', p); if (depuis) q = q.gt('maj', depuis); return q.order('maj').order('id').range(a, b); }),
  fiche: (id: string) => ok<Fiche>(sb.from('entites').select('*').eq('id', id).single()),
  creer: (p: string, type: string, champs: object) => ok<Fiche>(sb.rpc('creer_fiche', { p_projet: p, p_type: type, p_champs: champs })),
  modifier: (f: Fiche, champs: object, action = 'modification') => ok<Fiche>(sb.rpc('modifier_fiche', { p_id: f.id, p_version: f.version, p_champs: champs, p_action: action })),
  corbeille: (f: Fiche, jeter: boolean) => ok<Fiche>(sb.rpc('corbeille_fiche', { p_id: f.id, p_version: f.version, p_jeter: jeter })),
  revisions: (id: string) => ok<Revision[]>(sb.from('revisions').select('*').eq('entite_id', id).order('version', { ascending: false }).limit(200)),
  activite: (p: string) => ok<Revision[]>(sb.from('revisions').select('*').eq('projet_id', p).order('cree_le', { ascending: false }).limit(30)),
  prive: async (id: string) => (await ok<{ donnees: Record<string, string> }[]>(sb.from('entites_privees').select('donnees').eq('entite_id', id)))[0]?.donnees ?? null,
  enregistrerPrive: async (f: Fiche, donnees: object, existe: boolean) => { const t = sb.from('entites_privees'); const r = existe ? await t.update({ donnees, maj: new Date().toISOString() }).eq('entite_id', f.id) : await t.insert({ projet_id: f.projet_id, entite_id: f.id, donnees }); if (r.error) throw traduire(r.error); },
  discussion: (p: string, entite: string | null) => ok<string>(sb.rpc('ouvrir_discussion', { p_projet: p, p_entite: entite })),
  messages: async (d: string, avant?: string) => { let q = sb.from('messages').select('*').eq('discussion_id', d); if (avant) q = q.lt('cree_le', avant); return (await ok<Message[]>(q.order('cree_le', { ascending: false }).limit(60))).reverse(); },
  // Seulement les dates : le texte n'est pas relu pour compter
  messagesDesAutres: (p: string, moi: string, depuis: string) => ok<Omit<Message, 'texte'>[]>(sb.from('messages').select('id,discussion_id,auteur,cree_le').eq('projet_id', p).or(`auteur.is.null,auteur.neq.${moi}`).gt('cree_le', depuis).order('cree_le', { ascending: false }).limit(300)),
  dernierMessage: async (p: string) => (await ok<{ cree_le: string }[]>(sb.from('messages').select('cree_le').eq('projet_id', p).order('cree_le', { ascending: false }).limit(1)))[0]?.cree_le ?? '2000-01-01T00:00:00Z',
  fils: (p: string) => ok<{ id: string; entite_id: string | null }[]>(sb.from('discussions').select('id,entite_id').eq('projet_id', p)),
  envoyer: async (p: string, d: string, auteur: string, id: string, texte: string) => { const { error } = await sb.from('messages').insert({ id, projet_id: p, discussion_id: d, auteur, texte }); if (error && (error as { code?: string }).code !== '23505') throw traduire(error); },
  // L'affiche est lue avec le compte connecté : aucun lien public n'existe
  affiche: async (chemin: string) => { const { data, error } = await sb.storage.from('medias-prives').download(chemin); if (error || !data) throw traduire(error); return data; },
  envoyerImage: async (f: Fiche, image: Blob) => {
    const chemin = `${f.projet_id}/fiche-${f.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from('medias-prives').upload(chemin, image, { contentType: 'image/jpeg', cacheControl: '0' }); if (error) throw traduire(error);
    return chemin;
  },
  changerAffiche: async (p: Projet, image: Blob) => {
    const chemin = `${p.id}/affiche-${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from('medias-prives').upload(chemin, image, { contentType: 'image/jpeg', cacheControl: '0' }); if (error) throw traduire(error);
    return api.reglerProjet(p.id, { affiche: chemin });
  },
  // Ajoute les réglages manquants sans remplacer ceux qui existent (relus juste avant)
  completerProjet: async (id: string, ajout: Record<string, string>) => { const p = await ok<Projet>(sb.from('projets').select('*').eq('id', id).single()); return (await ok<Projet[]>(sb.from('projets').update({ donnees: { ...ajout, ...p.donnees } }).eq('id', id).select()))[0]; },
  iaInstallee: async () => !(await sb.from('avis_ia').select('id').limit(1)).error,
  listeAvis: (p: string, entite: string | null) => { const q = sb.from('avis_ia').select('*').eq('projet_id', p).not('question', 'in', '("#heros","#looks")'); return ok<Avis[]>((entite ? q.eq('entite_id', entite) : q.is('entite_id', null)).order('cree_le', { ascending: false }).limit(20)); },
  depenseIA: async (p: string) => { const d = new Date(); return (await ok<{ cout: number }[]>(sb.from('avis_ia').select('cout').eq('projet_id', p).gte('cree_le', new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString()))).reduce((s, x) => s + Number(x.cout), 0); },
  listeCreations: (p: string, mode: string) => ok<Creation[]>(sb.from('avis_ia').select('id,auteur,etat,cout,cree_le,contenu').eq('projet_id', p).eq('question', '#' + mode).order('cree_le', { ascending: false }).limit(5)),
  demanderHeros: (projet: string, mode: string, heros: { id: string; texte?: string }[]) => api.appelerIA({ projet, fiche: mode, heros }),
  // Repart toujours des réglages du moment ; « null » retire un réglage
  reglerProjet: async (id: string, change: Record<string, string | null>): Promise<Projet> => { const p = await ok<Projet>(sb.from('projets').select('*').eq('id', id).single()); return (await ok<Projet[]>(sb.from('projets').update({ donnees: Object.fromEntries(Object.entries({ ...p.donnees, ...change }).filter(([, v]) => v !== null)) }).eq('id', id).select()))[0]; },
  demanderAvis: (projet: string, fiche: string | null, question: string) => api.appelerIA({ projet, fiche, question }),
  appelerIA: async (body: Record<string, unknown>): Promise<void> => {
    const { error } = await sb.functions.invoke('avis-ia', { body });
    if (!error) return;
    const r = (error as { context?: Response }).context, m = r instanceof Response ? (await r.json().catch(() => null))?.message : '';
    if (m === 'Demande invalide.' && (body.fiche === 'heros' || body.fiche === 'looks')) throw new Erreur('IA', 'La fonction IA doit d’abord être mise à jour dans Supabase. Rien n’a été envoyé.');
    throw new Erreur('IA', r instanceof Response && r.status === 404 && !m?.includes('fiche') ? 'La fonction IA n’est pas encore installée dans Supabase.' : m || 'L’IA n’est pas joignable. Vérifie ta connexion.');
  },
  exporter: (p: string) => ok<Record<string, unknown>>(sb.rpc('exporter_projet', { p_projet: p })),
  restaurer: (p: string, contenu: object) => ok<{ fiches: number; versions: number; messages: number }>(sb.rpc('restaurer_projet', { p_projet: p, p: contenu })),
  noterSauvegarde: async (p: string, auteur: string, empreinte: string, nombre_fiches: number) => { const { error } = await sb.from('sauvegardes').insert({ projet_id: p, auteur, empreinte, nombre_fiches }); if (error) throw traduire(error); },
  derniereSauvegarde: async (p: string) => (await ok<{ cree_le: string }[]>(sb.from('sauvegardes').select('cree_le').eq('projet_id', p).order('cree_le', { ascending: false }).limit(1)))[0]?.cree_le ?? null,
};
