// Tout ce que le studio garde sur l'appareil passe par ici.
// Jamais : espace privé, messages, sauvegardes, liste des fiches.
const DEBUT = 'p13-brouillon-';
const cle = (compte: string, fiche: string) => DEBUT + compte + '-' + fiche;
export function lireBrouillon<T>(compte: string, fiche: string): T | null { try { return JSON.parse(localStorage.getItem(cle(compte, fiche)) ?? 'null'); } catch { return null; } }
export function garderBrouillon(compte: string, fiche: string, b: unknown) { try { if (b) localStorage.setItem(cle(compte, fiche), JSON.stringify(b)); else localStorage.removeItem(cle(compte, fiche)); } catch { /* stockage indisponible */ } }
const clesBrouillons = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(DEBUT)); } catch { return []; } };
export const nombreBrouillons = () => clesBrouillons().length;
export const effacerBrouillons = () => clesBrouillons().forEach((k) => localStorage.removeItem(k));
// Jusqu'où chaque discussion a été lue sur cet appareil : des dates, aucun texte
export type Lus = Record<string, string>;
export const lireLus = (compte: string): Lus | null => { try { return JSON.parse(localStorage.getItem('p13-lu-' + compte) ?? 'null'); } catch { return null; } };
export const garderLus = (compte: string, l: Lus) => { try { localStorage.setItem('p13-lu-' + compte, JSON.stringify(l)); } catch { /* stockage indisponible */ } };
