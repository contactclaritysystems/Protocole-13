export type Donnees = Record<string, string>;
export interface Fiche {
  id: string; projet_id: string; type: string; parent_id: string | null; titre: string; resume: string; donnees: Donnees;
  tags: string[]; statut: string; visibilite: string; ordre: number; version: number;
  modifie_par: string | null; cree_le: string; maj: string; supprime_le: string | null;
}
export interface Revision { id: string; entite_id: string; version: number; action: string; avant: Partial<Fiche> | null; apres: Partial<Fiche>; auteur: string | null; cree_le: string }
export interface Message { id: string; discussion_id: string; auteur: string | null; texte: string; cree_le: string }
export interface Membre { projet_id: string; user_id: string; nom: string }
export interface Projet { id: string; titre: string; donnees: Donnees; plafond_ia_mensuel: number }

export type HerosPropose = Record<string, string>
export interface Creation { id: string; auteur: string | null; etat: 'en_cours' | 'pret' | 'echec'; cout: number; cree_le: string; contenu: { message?: string; equipe: string; alertes: string[]; heros: HerosPropose[] } | null }
export interface PointAvis { point: string; idees: string[] }
export interface Avis { id: string; entite_id: string | null; version: number | null; auteur: string | null; question: string; etat: 'en_cours' | 'pret' | 'echec'; cout: number; cree_le: string;
  contenu: { message?: string; verdict: string; note: number; bien: string[]; pas_bien: PointAvis[]; manque: PointAvis[]; idee: string; a_faire: string } | null }

export const STATUTS: Record<string, string> = { idee: 'Idée', a_verifier: 'À vérifier', proposition: 'Proposition', discussion: 'En discussion', a_valider: 'À valider', valide: 'Validé', refuse: 'Refusé', archive: 'Archivé' };
export const VISIBILITES: Record<string, string> = { createurs: 'Réservé aux créateurs', public: 'Connu du public' };

export interface Champ { cle: string; nom: string; long?: boolean; choix?: string[]; groupe?: string }
export interface TypeContenu { nom: string; pluriel: string; nouveau: string; parent?: string; enfant?: string; champs: Champ[] }
const notes: Champ = { cle: 'notes', nom: 'Notes', long: true };
const groupe = (nom: string, l: Champ[]): Champ[] => l.map((c) => ({ ...c, groupe: nom }));
export const LOOK: Champ[] = [{ cle: 'sexe', nom: 'Fille ou garçon', choix: ['Fille', 'Garçon'] }, { cle: 'silhouette', nom: 'Silhouette', long: true }, { cle: 'cheveux', nom: 'Cheveux', long: true }, { cle: 'visage', nom: 'Yeux et visage', long: true }, { cle: 'tenue', nom: 'Tenue', long: true }, { cle: 'couleurs', nom: 'Couleurs' }, { cle: 'objet', nom: 'Objet fétiche' }, { cle: 'effet', nom: 'Effet visible du pouvoir', long: true }];
export const TYPES: Record<string, TypeContenu> = {
  decision: { nom: 'Décision', pluriel: 'Décisions', nouveau: 'Nouvelle question à trancher', champs: [{ cle: 'numero', nom: 'Numéro' }, { cle: 'actuel', nom: 'Version actuelle', long: true }, { cle: 'propose', nom: 'Nouvelle version proposée', long: true }, { cle: 'effets', nom: 'Ce que cela change', long: true }, { cle: 'reponse', nom: 'Vos réponses', long: true }, notes] },
  personnage: { nom: 'Personnage', pluriel: 'Personnages', nouveau: 'Nouveau personnage', champs: [
    { cle: 'categorie', nom: 'Catégorie', choix: ['Héros principal', 'Allié', 'Antagoniste', 'Personnage secondaire', 'Créature', 'Version alternative'] },
    { cle: 'age', nom: 'Âge au début de l’histoire' }, { cle: 'role', nom: 'Rôle' }, { cle: 'signature', nom: 'Signature' },
    ...groupe('Son pouvoir', [{ cle: 'pouvoir', nom: 'Ce qu’il ou elle sait faire', long: true }, { cle: 'exemples', nom: 'Exemples dans l’histoire', long: true }, { cle: 'limite', nom: 'Sa limite', long: true }, LOOK.find((c) => c.cle === 'effet')!]),
    ...groupe('Son caractère', [{ cle: 'personnalite', nom: 'Personnalité du héros', long: true }, { cle: 'envie', nom: 'Ce qu’il ou elle veut', long: true }, { cle: 'defaut', nom: 'Défaut', long: true }, { cle: 'peur', nom: 'Peur', long: true }, { cle: 'replique', nom: 'Réplique', long: true }]),
    ...groupe('Son look', LOOK.filter((c) => c.cle !== 'effet')), notes] },
  univers: { nom: 'Univers', pluriel: 'Univers', nouveau: 'Nouvel élément', champs: [
    { cle: 'categorie', nom: 'Catégorie', choix: ['Réalité', 'Lieu', 'Signature', 'Loi de l’univers', 'Organisation', 'Créature', 'Objet', 'Symbole', 'Événement historique', 'Mystère', 'Question non résolue'] }, { cle: 'description', nom: 'Description', long: true }, notes] },
  saison: { nom: 'Saison', pluriel: 'Saisons', nouveau: 'Nouvelle saison', enfant: 'chapitre', champs: [{ cle: 'numero', nom: 'Numéro' }, { cle: 'histoire', nom: 'Histoire détaillée', long: true }, { cle: 'enjeux', nom: 'Enjeux', long: true }, notes] },
  chapitre: { nom: 'Chapitre', pluriel: 'Chapitres', nouveau: 'Nouveau chapitre', parent: 'saison', enfant: 'episode', champs: [{ cle: 'numero', nom: 'Numéro' }, { cle: 'histoire', nom: 'Histoire détaillée', long: true }, notes] },
  episode: { nom: 'Épisode', pluriel: 'Épisodes', nouveau: 'Nouvel épisode', parent: 'chapitre', enfant: 'scene', champs: [{ cle: 'numero', nom: 'Numéro' }, { cle: 'duree', nom: 'Durée cible' }, { cle: 'scenario', nom: 'Scénario', long: true }, notes] },
  scene: { nom: 'Scène', pluriel: 'Scènes', nouveau: 'Nouvelle scène', parent: 'episode', champs: [{ cle: 'numero', nom: 'Numéro' }, { cle: 'action', nom: 'Actions', long: true }, { cle: 'dialogues', nom: 'Dialogues', long: true }, notes] },
  video: { nom: 'Vidéo', pluriel: 'Vidéos', nouveau: 'Nouvelle vidéo', champs: [{ cle: 'numero', nom: 'Numéro' }, { cle: 'type', nom: 'Type', choix: ['Teaser', 'Présentation de personnage', 'Bande-annonce', 'Épisode', 'Extrait', 'Vidéo promotionnelle', 'Making-of'] }, { cle: 'objectif', nom: 'Objectif' }, { cle: 'duree', nom: 'Durée cible' }, { cle: 'format', nom: 'Format', choix: ['9:16', '16:9', '1:1'] }, { cle: 'script', nom: 'Script', long: true }, notes] },
};
export const nomChamp = (type: string, cle: string): string => ({ titre: 'Titre', resume: 'Résumé', statut: 'Statut', visibilite: 'Visibilité', tags: 'Tags', parent_id: 'Rattachement', ordre: 'Ordre', corbeille: 'Corbeille', images: 'Images', portrait: 'Portrait officiel', cadre: 'Cadrage du portrait' } as Record<string, string>)[cle] ?? TYPES[type]?.champs.find((c) => c.cle === cle)?.nom ?? cle;

// Passions et activités ne font plus qu'une case. L'ancien texte des activités est ajouté à la suite, jamais perdu
export function fusionner(d: Record<string, string>): Record<string, string> {
  const a = (d.activites_reelles ?? '').trim(), p = (d.passions_reelles ?? '').trim(), vide = (t: string) => !t || /^à définir\.?$/i.test(t);
  if (vide(a)) return d;
  const deja = p.toLowerCase().includes(a.toLowerCase().replace(/\.$/, ''));
  return { ...d, passions_reelles: vide(p) ? a : deja ? p : `${p}\n${a}`, activites_reelles: '' };
}
