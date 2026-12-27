// Sauvegardes chiffrées (AES-256) : sans le mot de passe, le fichier est illisible.
const enc = new TextEncoder();
const b64 = (a: ArrayBuffer | Uint8Array) => { const u = new Uint8Array(a as ArrayBuffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const de64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const TOURS = 600000;
async function cle(mdp: string, sel: Uint8Array<ArrayBuffer>, tours: number) {
  const k = await crypto.subtle.importKey('raw', enc.encode(mdp), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function chiffrer(contenu: unknown, mdp: string) {
  const clair = enc.encode(JSON.stringify(contenu)), sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const empreinte = [...new Uint8Array(await crypto.subtle.digest('SHA-256', clair))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel, TOURS), clair);
  return { fichier: JSON.stringify({ format: 'protocole13-sauvegarde-chiffree', tours: TOURS, sel: b64(sel), iv: b64(iv), contenu: b64(c) }), empreinte };
}
export async function dechiffrer(fichier: string, mdp: string): Promise<Record<string, unknown>> {
  let j: { format: string; tours: number; sel: string; iv: string; contenu: string };
  try { j = JSON.parse(fichier); } catch { throw new Error('Ce fichier n’est pas une sauvegarde du studio.'); }
  if (j.format !== 'protocole13-sauvegarde-chiffree') throw new Error('Ce fichier n’est pas une sauvegarde du studio.');
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(j.iv) }, await cle(mdp, de64(j.sel), j.tours), de64(j.contenu)))); }
  catch { throw new Error('Mot de passe incorrect ou fichier abîmé.'); }
}
