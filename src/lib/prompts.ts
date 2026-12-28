import type { Fiche } from './types';

// Compose les prompts d'images à partir des fiches, sur le téléphone : aucun appel à l'IA, aucun nom de personnage ni âge dedans
export const STYLE = `Manga d'aventure moderne et original, en 2D et en couleurs, comme extrait d'un épisode.
Traits noirs vifs, épais sur les contours, fins à l'intérieur. Une seule ombre par couleur, bien marquée, aux bords nets. Cheveux en grandes mèches nettes. Couleurs fortes.
Regards vifs et expressifs, grands iris avec deux reflets, sourcils dynamiques. Les enfants gardent clairement leur âge d'enfant.
Pas de petites hachures, pas de texture, pas de dégradé flou, pas de 3D, pas de rendu photo.
Bleu nuit et bleu de Marseille dominants. Chaque pouvoir a la couleur de son héros, avec un fin cœur turquoise. Le turquoise seul est réservé aux phénomènes étranges.
Style propre à ce manga : ne pas imiter un auteur, une série ou un personnage existant.`;
export interface Sorte { cle: string; nom: string; joindre?: boolean }
const LIEUX = ['Lieu', 'Réalité'];
export function sortes(f: Fiche): Sorte[] {
  if (f.type === 'personnage') return [{ cle: 'planche', nom: 'Planche de référence' }, { cle: 'portrait', nom: 'Portrait', joindre: true }, { cle: 'expressions', nom: 'Expressions', joindre: true }, { cle: 'pouvoir', nom: 'Planche de pouvoir', joindre: true }, { cle: 'action', nom: 'En action', joindre: true }];
  if (f.type === 'univers') return LIEUX.includes(f.donnees.categorie) ? [{ cle: 'jour', nom: 'De jour' }, { cle: 'nuit', nom: 'À minuit' }] : [{ cle: 'image', nom: 'Image' }];
  return [{ cle: 'image', nom: 'Image clé', joindre: true }];
}
export const lookPret = (f: Fiche) => !!(f.donnees.cheveux?.trim() && f.donnees.tenue?.trim());

const net = (t = '') => t.split(/\n\s*(?:À DÉFINIR|À VALIDER|QUESTIONS? OUVERTES?)/i)[0].split('\n').filter((l) => !/^\s*(statut|point de vigilance)\b/i.test(l)).join('\n').replace(/\b\d{1,2} ?ans\b/giu, '').replace(/, *,/g, ',').replace(/\n{3,}/g, '\n\n').trim();
const court = (t: string, n: number) => t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n)) + '…';
const point = (n: string, t?: string) => t?.trim() ? `- ${n} : ${net(t).replace(/\s*\n+\s*/g, ' ')}\n` : '';
const enfant = (f: Fiche) => { const h = f.donnees.categorie === 'Héros principal'; return f.donnees.sexe === 'Fille' ? (h ? 'une enfant, fille' : 'une fille ou une femme') : f.donnees.sexe === 'Garçon' ? (h ? 'un enfant, garçon' : 'un garçon ou un homme') : h ? 'un enfant' : 'un personnage'; };
const look = (f: Fiche) => { const d = f.donnees; return `- C'est ${enfant(f)}\n` + point('Silhouette', d.silhouette) + point('Cheveux', d.cheveux) + point('Yeux et visage', d.visage) + point('Tenue', d.tenue) + point('Couleurs', d.couleurs) + point('Objet fétiche', d.objet); };
const echappe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const motif = (n: string) => new RegExp(`(?<!\\p{L})${echappe(n)}(?!\\p{L})`, 'giu');
export type Reels = Record<string, string>; // identifiant de fiche → prénom réel, à retirer

export function anonyme(t: string, persos: Fiche[], reels: Reels, noms: Map<string, string>) {
  const l = persos.flatMap((p) => [p.titre, reels[p.id]].filter((n) => n?.trim()).map((n) => [n.trim(), noms.get(p.id) ?? 'le personnage'] as const)).sort((a, b) => b[0].length - a[0].length);
  return l.reduce((x, [n, r]) => x.replace(motif(n), r), t);
}
const REGLES = 'Une seule image. Aucun texte, aucune lettre, aucune signature. Mains et visages bien dessinés. Image familiale, sans sang ni violence.';
const fin = (format: string, regles = REGLES) => `\nFORMAT : ${format}\nRÈGLES : ${regles}`;
// Réglages appris avec les premières images à plusieurs
const LUMIERE = 'LUMIÈRE : une seule source, la même pour le décor et les personnages. Lisière de lumière nette sur les cheveux et les épaules, ombres franches du côté opposé. Les personnages font vraiment partie du décor.\nFOND : peint comme un décor de dessin animé, aplats, formes simplifiées, contours légers. Rien de photographique.\n';
const ensemble = (n: number) => n > 1 ? `TAILLES : respecte exactement les différences de taille des planches. Les tout petits restent de tout petits enfants, tête ronde et corps compact. Les plus grands restent des enfants, jamais des ados.\nNE PAS MÉLANGER : chaque visage, coiffure, grain de beauté, objet et couleur reste sur son seul personnage.\nExactement ${n} personnages et ${n * 2} mains, ni plus ni moins.\n` : '';
const JOINTE = 'L\'image jointe est la planche de référence. Garde exactement le même visage, la même coiffure, la même tenue et les mêmes couleurs.\n\n';

export function prompt(f: Fiche, sorte: string, style: string, fiches: Fiche[], reels: Reels): string {
  const persos = fiches.filter((x) => x.type === 'personnage' && !x.supprime_le), d = f.donnees, S = `STYLE :\n${style.trim()}\n\n`;
  let t = '';
  if (f.type === 'personnage') {
    const pouvoir = point('Pouvoir', [d.signature, d.pouvoir].filter((x) => x?.trim()).join('. ')) + point('Ce qu\'on voit quand il s\'active', d.effet);
    const P = `PERSONNAGE :\n${look(f)}`;
    if (sorte === 'planche') t = `Si une image est jointe, c'est la planche d'un AUTRE personnage du même manga. Reprends seulement son style de dessin et sa mise en page. Ne reprends ni son visage, ni sa coiffure, ni sa tenue, ni son objet.\n\nCrée la planche de référence d'un nouveau personnage de manga original.\n\n${S}${P}\nSUR LA PLANCHE : le même personnage en pied, trois fois à la même taille : de face, de profil gauche, de dos. À droite, trois petits visages : calme, décidé, mort de rire. Son objet fétiche en dessous. Pose naturelle, lumière neutre, aucun effet de pouvoir. Fond uni clair. Tout doit être identique d'une vue à l'autre.\n${fin('paysage, 3:2')}`;
    if (sorte === 'portrait') t = `${JOINTE}Crée le portrait de ce personnage de manga.\n\n${S}${P}\nCADRAGE : visage et épaules, au centre, il regarde vers nous avec son expression habituelle. Fond simple dans sa couleur dominante, avec une touche de Marseille au loin.\n${fin('carré, 1:1')}`;
    if (sorte === 'expressions') t = `${JOINTE}Crée une planche de six expressions de ce personnage de manga.\n\n${S}${P}\nSUR LA PLANCHE : six visages de même taille, en deux rangées : joie, colère, peur, surprise, tristesse, fou rire. Expressions bien marquées, comme dans un manga. Fond uni clair.\n${fin('paysage, 3:2')}`;
    if (sorte === 'pouvoir') t = `La première image jointe est la planche de référence officielle du personnage. Garde exactement son visage, sa coiffure, sa tenue, ses couleurs, sa taille et le style de dessin. Si une deuxième image est jointe, c'est la planche de pouvoir d'un AUTRE personnage : reprends seulement le fond et la mise en page, ni sa couleur d'énergie, ni aucun détail de son visage.\n\nCrée la planche de pouvoir du personnage : trois fois le même, en pied, à la même taille, de gauche à droite.\n\n${S}${P}${pouvoir}${point('Limite', d.limite)}\n1. ÉVEIL : son pouvoir apparaît pour la première fois, tout petit. Il est surpris.\n2. MAÎTRISE : il l'utilise volontairement. Regard décidé, pose forte. On comprend le pouvoir au premier regard.\n3. DÉBORDEMENT : il ne le contrôle plus, et on voit sa limite.\n\nCOULEUR DE L'ÉNERGIE : la couleur dominante du personnage${d.couleurs?.trim() ? ` (${net(d.couleurs).split(/[,.\n]/)[0].trim().toLowerCase()})` : ''}, très lumineuse et plus claire que ses habits. Seulement un fin filet blanc-turquoise au cœur des traits. Elle touche son corps et l'éclaire vraiment : visage, mains et vêtements proches.\nÀ droite, en petit : sa main ou son objet en gros plan avec l'énergie, et son œil avec un reflet de cette couleur. Fond gris bleuté foncé, uni.\n${fin('paysage, 3:2')}`;
    if (sorte === 'action') t = `${JOINTE}Crée une image de ce personnage de manga en pleine action, au moment où il utilise son pouvoir.\n\n${S}${P}${pouvoir}\nCADRAGE : en pied, vu légèrement d'en bas, mouvement très lisible, cheveux et vêtements emportés. Décor de Marseille en arrière-plan. On doit comprendre le pouvoir au premier regard.\n${LUMIERE}${fin('portrait, 2:3')}`;
    return anonyme(t, persos, reels, new Map());
  }
  if (f.type === 'univers') {
    const lieu = LIEUX.includes(d.categorie), desc = court(net(d.description || f.resume), 1200);
    t = lieu ? `Crée un décor de manga : ${f.titre}.\n\n${S}LE LIEU :\n${desc || 'À imaginer à partir de son nom.'}\n\nMOMENT : ${sorte === 'nuit' ? 'minuit. Tout est anormalement calme, avec des lueurs étranges.' : 'pleine journée, grand soleil, ciel très bleu.'}\nCADRAGE : plan large, sans personnage, avec de la place au premier plan pour en ajouter. Si le lieu existe à Marseille, il doit être reconnaissable.\nFOND : peint comme un décor de dessin animé, aplats, formes simplifiées, contours légers. Rien de photographique.\n${fin('paysage, 16:9')}`
      : `Crée une illustration de manga pour présenter cet élément de l'histoire : ${f.titre}.\n\n${S}DESCRIPTION :\n${desc || 'À préciser avant de lancer.'}\n\nCADRAGE : l'élément au centre, très lisible, fond sobre.\n${fin('carré, 1:1')}`;
    return anonyme(t, persos, reels, new Map());
  }
  const recit = net([f.resume, d.action, d.scenario, d.script, d.histoire].filter(Boolean).join('\n\n')), la = presents(f, persos, reels);
  const noms = new Map(la.map((p, i) => [p.id, `Personnage ${i + 1}`])), dit = anonyme(court(recit, 1800), persos, reels, noms);
  const format = d.format === '9:16' ? 'vertical, 9:16' : d.format === '1:1' ? 'carré, 1:1' : 'paysage, 16:9';
  t = `${la.length ? `Les images jointes sont les planches de référence des personnages, dans l'ordre. Garde exactement leurs visages, coiffures, tenues et couleurs.\n\n` : ''}Crée l'image clé de cette scène de manga : choisis l'instant le plus fort et ne montre que lui.\n\n${S}LA SCÈNE :\n${dit || 'À préciser avant de lancer.'}\n${la.map((p, i) => `\nPERSONNAGE ${i + 1} :\n${anonyme(look(p), persos, reels, noms)}`).join('')}\nCADRAGE : cinématographique, l'action se comprend en une seconde.\n${LUMIERE}${ensemble(la.length)}${fin(format)}`;
  return t;
}
export const presents = (f: Fiche, persos: Fiche[], reels: Reels = {}) => { const d = f.donnees, t = [f.titre, f.resume, d.action, d.scenario, d.script, d.histoire, d.dialogues].join('\n'); return persos.filter((p) => motif(p.titre).test(t) || (reels[p.id] && motif(reels[p.id]).test(t))); };

export function promptEquipe(sorte: 'equipe' | 'affiche', heros: Fiche[], style: string, titre: string, reels: Reels) {
  const noms = new Map(heros.map((p, i) => [p.id, `Personnage ${i + 1}`]));
  const t = `Les images jointes sont les planches de référence des héros, dans l'ordre. Garde exactement leurs visages, coiffures, tenues et couleurs.\n\n${sorte === 'equipe' ? `Crée une image de manga avec ces ${heros.length} héros réunis.` : `Crée l'affiche d'un manga avec ces ${heros.length} héros.`}\n\nSTYLE :\n${style.trim()}\n${heros.map((p, i) => `\nPERSONNAGE ${i + 1} :\n${look(p)}`).join('')}\nCADRAGE : ${sorte === 'equipe' ? 'les héros côte à côte, en pied, tailles différentes respectées. Chacun a une attitude à lui, on sent qu\'ils s\'aiment et se chamaillent. Le Vieux-Port de Marseille derrière eux.' : 'les héros groupés au premier plan, regards décidés. Derrière eux, Marseille à minuit et une grande horloge à treize heures dans le ciel. Place libre en haut pour le titre.'}\n${LUMIERE}${ensemble(heros.length)}`;
  return anonyme(t, heros, reels, noms) + (sorte === 'equipe' ? fin('paysage, 3:2') : fin('portrait, 2:3', `Une seule image. Le seul texte est le titre, écrit en haut, sans faute : « ${titre} ». Mains et visages bien dessinés. Image familiale, sans sang ni violence.`));
}
