import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';

// Un cadrage est un carré dans l'image, gardé en pourcentages : largeur affichée, décalage gauche, décalage haut. L'image d'origine n'est jamais modifiée.
export function styleCadre(c?: string): CSSProperties | undefined {
  const [w, l, t] = (c ?? '').split(',').map(Number);
  return w >= 50 && l >= 0 && t >= 0 ? { position: 'absolute', width: `${w}%`, height: 'auto', maxWidth: 'none', left: `${-l}%`, top: `${-t}%`, objectFit: 'fill' } : undefined;
}
interface Vue { z: number; x: number; y: number } // zoom, puis centre du carré entre 0 et 1

export function Recadrer({ url, cadre, occupe, garder, annuler }: { url: string; cadre?: string; occupe: boolean; garder: (cadre: string) => void; annuler: () => void }) {
  const [t, setT] = useState<{ l: number; h: number } | null>(null), [v, setV] = useState<Vue>({ z: 1, x: 0.5, y: 0 }), boite = useRef<HTMLDivElement>(null), doigts = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => { const avant = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = avant; }; }, []);
  const petit = t ? Math.min(t.l, t.h) : 1, max = t ? Math.max(4, t.l / t.h * 4) : 4;
  const borner = (n: Vue): Vue => { const z = Math.min(max, Math.max(1, n.z)), dx = petit / z / (t?.l ?? 1) / 2, dy = petit / z / (t?.h ?? 1) / 2; return { z, x: Math.min(1 - dx, Math.max(dx, n.x)), y: Math.min(1 - dy, Math.max(dy, n.y)) }; };
  const charge = (i: HTMLImageElement) => {
    const l = i.naturalWidth, h = i.naturalHeight, p = Math.min(l, h), [w, g, d] = (cadre ?? '').split(',').map(Number); setT({ l, h });
    if (w >= 50 && g >= 0 && d >= 0) { const s = l / (w / 100); setV({ z: p / s, x: (g / 100 * s + s / 2) / l, y: (d / 100 * s + s / 2) / h }); } else if (l / h > 1.3) setV({ z: 2, x: 0.17, y: p / 2 / h / 2 }); // planche : commence sur le personnage de face, à gauche
    else setV({ z: 1, x: 0.5, y: p / h / 2 });
  };
  // Un doigt déplace, deux doigts zooment
  const bouger = (e: PointerEvent) => {
    const m = doigts.current, a = m.get(e.pointerId); if (!a || !t || !boite.current) return;
    const b = { x: e.clientX, y: e.clientY }, autre = [...m].find(([k]) => k !== e.pointerId)?.[1], cote = boite.current.clientWidth; m.set(e.pointerId, b);
    const facteur = autre ? Math.hypot(b.x - autre.x, b.y - autre.y) / Math.max(1, Math.hypot(a.x - autre.x, a.y - autre.y)) : 1, part = autre ? 0.5 : 1;
    setV((n) => { const s = petit / n.z / cote; return borner({ z: n.z * facteur, x: n.x - (b.x - a.x) * s / t.l * part, y: n.y - (b.y - a.y) * s / t.h * part }); });
  };
  const lacher = (e: PointerEvent) => { doigts.current.delete(e.pointerId); };
  const s = petit / v.z, texte = t ? [t.l / s * 100, Math.max(0, (v.x * t.l - s / 2) / s * 100), Math.max(0, (v.y * t.h - s / 2) / s * 100)].map((n) => n.toFixed(2)).join(',') : '';
  return <div className="recadrer" role="dialog" aria-modal="true" aria-label="Recadrer le portrait"><div>
    <h2>Recadrer le portrait</h2><p>Déplace l’image avec un doigt, zoome avec deux doigts ou avec la barre.</p>
    <div ref={boite} className="viseur" onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}><img src={url} alt="" draggable={false} style={styleCadre(texte)} onLoad={(e) => charge(e.currentTarget)} /></div>
    <input type="range" aria-label="Zoom" min={1} max={max} step={0.01} value={v.z} onChange={(e) => setV((n) => borner({ ...n, z: Number(e.target.value) }))} />
    <div className="barre"><button className="fort" disabled={!t || occupe} onClick={() => garder(texte)}>{occupe ? 'Un instant…' : 'Enregistrer'}</button><button disabled={occupe} onClick={annuler}>Annuler</button></div></div></div>;
}
