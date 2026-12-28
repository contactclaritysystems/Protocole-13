import { useState } from 'react';
import { reduireImage } from '../composants/Affiche';
import { api, sb, traduire } from '../lib/api';
import { effacerBrouillons, nombreBrouillons } from '../lib/appareil';
import { chiffrer, dechiffrer } from '../lib/sauvegarde';
import { useStudio } from '../lib/studio';

export function Parametres() {
  const { projet, moi, nom, fiches, enDirect, dire, relire, majProjet } = useStudio();
  const [m1, setM1] = useState(''), [m2, setM2] = useState(''), [mr, setMr] = useState(''), [mdp, setMdp] = useState(''), [fichier, setFichier] = useState<File | null>(null), [occupe, setOccupe] = useState(''), [prete, setPrete] = useState<{ f: File; empreinte: string; n: number } | null>(null), [theme, setTheme] = useState(document.documentElement.dataset.theme ?? '');
  const faire = async (quoi: string, f: () => Promise<void>) => { setOccupe(quoi); try { await f(); } catch (e) { dire(e instanceof Error && !('code' in e) ? e.message : traduire(e).message); } setOccupe(''); };
  const sauver = () => faire('sauver', async () => {
    const x = await api.exporter(projet.id), { fichier: c, empreinte } = await chiffrer(x, m1);
    // On vérifie que le fichier se relit avant de le déclarer bon
    await dechiffrer(c, m1);
    const d = new Date(), titre = `protocole13-sauvegarde-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    setPrete({ f: new File([c], titre, { type: 'application/json' }), empreinte, n: (x.entites as unknown[]).length }); setM1(''); setM2('');
  });
  // Sur téléphone, un téléchargement coupe les requêtes en cours : on passe par la feuille de partage,
  // et la sauvegarde n'est notée qu'une fois le fichier réellement enregistré
  const ranger = () => faire('ranger', async () => {
    const { f, empreinte, n } = prete!;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); } catch (e) { if ((e as Error).name === 'AbortError') throw new Error('Fichier non enregistré. Réessaie.'); throw e; }
      await api.noterSauvegarde(projet.id, moi, empreinte, n);
    } else {
      await api.noterSauvegarde(projet.id, moi, empreinte, n);
      const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    }
    setPrete(null); dire(`Sauvegarde de ${n} fiches enregistrée`);
  });
  return <section className="page"><h1>Sauvegarde et réglages</h1>
    <p className="gris">Connecté : {nom(moi)}. {enDirect ? 'Synchronisation en direct.' : 'Temps réel coupé, mise à jour toutes les 20 secondes.'}</p>
    <details className="rayon" open><summary><strong>Sauvegarde</strong></summary><p>Tout le studio dans un fichier protégé, sauf les images. Note le mot de passe : sans lui, le fichier est perdu.</p>
    <form className="champs" onSubmit={(e) => { e.preventDefault(); sauver(); }}><label>Mot de passe (12 caractères minimum)<input type="password" autoComplete="new-password" minLength={12} required value={m1} onChange={(e) => setM1(e.target.value)} /></label><label>Répéter<input type="password" autoComplete="new-password" required value={m2} onChange={(e) => setM2(e.target.value)} /></label>
      <div className="barre plein"><button className="fort" disabled={!!occupe || m1.length < 12 || m1 !== m2}>{occupe === 'sauver' ? 'Création…' : 'Créer la sauvegarde'}</button></div></form>
    {prete && <div className="alerte"><p>Sauvegarde de {prete.n} fiches créée et relue. Il reste à enregistrer le fichier.</p><button className="fort" disabled={!!occupe} onClick={ranger}>Enregistrer le fichier</button></div>}</details>
    <details className="rayon"><summary><strong>Affiche d’accueil</strong></summary>
    <label className="choix-image"><span>{occupe === 'affiche' ? 'Envoi…' : projet.donnees.affiche ? 'Changer l’affiche' : 'Choisir l’affiche'}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={!!occupe} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) faire('affiche', async () => { majProjet(await api.changerAffiche(projet, await reduireImage(f))); dire('Affiche enregistrée'); }); }} /></label></details>
    <details className="rayon"><summary><strong>Restaurer une sauvegarde</strong></summary><p>Possible seulement dans un projet vide, pour ne rien écraser.</p>
    <form className="champs" onSubmit={(e) => { e.preventDefault(); if (fichier) faire('restaurer', async () => { const r = await api.restaurer(projet.id, await dechiffrer(await fichier.text(), mr)); await relire(); dire(`${r.fiches} fiches, ${r.versions} versions et ${r.messages} messages restaurés`); }); }}>
      <label>Fichier<input type="file" accept=".json,application/json" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label><label>Mot de passe<input type="password" autoComplete="off" value={mr} onChange={(e) => setMr(e.target.value)} /></label>
      <div className="barre plein"><button disabled={!!occupe || !fichier || !mr || fiches.length > 0}>{occupe === 'restaurer' ? 'Restauration…' : 'Restaurer'}</button></div></form></details>
    <details className="rayon"><summary><strong>Apparence</strong></summary><select value={theme} aria-label="Apparence" onChange={(e) => { const t = e.target.value; setTheme(t); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; try { localStorage.setItem('p13-theme', t); } catch { /* sans effet */ } }}><option value="">Comme l’appareil</option><option value="dark">Sombre</option><option value="light">Clair</option></select></details>
    <details className="rayon"><summary><strong>Changer mon mot de passe</strong></summary><form className="ligne" onSubmit={(e) => { e.preventDefault(); faire('mdp', async () => { const { error } = await sb.auth.updateUser({ password: mdp }); if (error) throw new Error('Mot de passe refusé : ' + error.message); setMdp(''); dire('Mot de passe changé'); }); }}><input type="password" autoComplete="new-password" minLength={12} required value={mdp} onChange={(e) => setMdp(e.target.value)} placeholder="Nouveau mot de passe" aria-label="Nouveau mot de passe" /><button disabled={mdp.length < 12 || !!occupe}>Changer</button></form></details>
    <Deconnexion /></section>;
}

function Deconnexion() {
  const [sur, setSur] = useState(false), n = nombreBrouillons();
  return <div className="barre"><button onClick={() => { if (n && !sur) { setSur(true); return; } effacerBrouillons(); sb.auth.signOut({ scope: 'local' }); }}>{sur ? 'Se déconnecter et effacer' : 'Se déconnecter'}</button>
    {sur && <><span>{n} brouillon{n > 1 ? 's' : ''} non enregistré{n > 1 ? 's' : ''} {n > 1 ? 'seront perdus' : 'sera perdu'}.</span><button onClick={() => setSur(false)}>Annuler</button></>}</div>;
}
