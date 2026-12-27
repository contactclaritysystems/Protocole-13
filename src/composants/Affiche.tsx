import { useEffect, useState } from 'react';
import { api } from '../lib/api';
// Affiche d'accueil : la rade, la colline et un cadran à treize heures.
const PI2 = Math.PI * 2;
const toits = [[0, 62], [34, 78], [72, 56], [112, 84], [150, 66], [196, 90], [240, 60], [286, 74], [820, 70], [866, 92], [908, 64], [950, 86], [1000, 58], [1046, 76], [1096, 66], [1150, 88]];
export function Affiche({ titre, sousTitre }: { titre: string; sousTitre: string }) {
  return <header className="affiche">
    <svg viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b6fb0" /><stop offset=".62" stopColor="#2faee0" /><stop offset="1" stopColor="#a9e3f6" /></linearGradient>
        <linearGradient id="mer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1583bd" /><stop offset="1" stopColor="#063655" /></linearGradient>
      </defs>
      <rect width="1200" height="520" fill="url(#ciel)" />
      <g stroke="#fff" fill="none"><circle cx="600" cy="205" r="172" strokeWidth="3" opacity=".9" /><circle cx="600" cy="205" r="150" strokeWidth="1" opacity=".6" />
        {Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * PI2 - Math.PI / 2; return <line key={i} x1={600 + Math.cos(a) * 150} y1={205 + Math.sin(a) * 150} x2={600 + Math.cos(a) * 172} y2={205 + Math.sin(a) * 172} strokeWidth={i ? 5 : 11} />; })}
        <path d="M600 205L600 82M600 205L668 146" strokeWidth="6" strokeLinecap="round" /></g>
      <path d="M0 372L70 336 150 350 250 300 340 326 420 312V420H0zM1200 372L1120 322 1030 344 930 304 840 332 780 318V420H1200z" fill="#5fb9da" />
      <path d="M330 420C400 376 450 372 500 330 530 306 560 296 600 296S672 306 702 330C752 372 800 376 870 420z" fill="#0c5681" />
      <path d="M600 296C640 296 672 306 702 330 752 372 800 376 870 420H640C652 380 640 330 600 296z" fill="#0a466b" />
      <g fill="#f7fbfd"><path d="M556 300V256H640V300z" /><path d="M566 256a32 20 0 0164 0z" /><path d="M578 300V176H612V300z" /><path d="M582 176V152H608V176z" /><path d="M590 152V134H600V152z" /></g>
      <path d="M598 300V176H612V300zM622 300V256H640V300zM600 176V152H608V176z" fill="#bfd9e6" />
      <g fill="#0b6fb0">{[196, 222, 248].map((y) => <path key={y} d={`M588 ${y + 14}V${y + 4}a6 6 0 0112 0V${y + 14}z`} />)}<path d="M566 292V278a7 7 0 0114 0V292zM618 292V278a7 7 0 0114 0V292z" /></g>
      <path d="M595 134c-5-9-3-19 0-22 3 3 5 13 0 22z" fill="#ffcf5a" /><circle cx="595" cy="110" r="3.4" fill="#ffcf5a" />
      <g>{toits.map(([x, h], i) => <g key={x}><rect x={x} y={420 - h} width={48} height={h} fill={i % 3 ? '#f4e6d3' : '#ffffff'} /><rect x={x + 34} y={420 - h} width={14} height={h} fill="#cfdde2" /><path d={`M${x - 3} ${421 - h}h54l-7-11H${x + 4}z`} fill="#ef6a47" />{[14, 34, 54].filter((d) => d + 14 < h).map((d) => <path key={d} d={`M${x + 8} ${420 - h + d}h7v10h-7zM${x + 21} ${420 - h + d}h7v10h-7z`} fill="#0c5681" />)}</g>)}</g>
      <rect y="420" width="1200" height="100" fill="url(#mer)" />
      <g stroke="#bfeafa" strokeWidth="3" strokeLinecap="round" opacity=".75"><path d="M470 440h70M590 448h110M520 466h46M660 470h84M380 482h90M760 446h60M860 478h70M250 452h56M1000 456h74M120 474h70" /></g>
      <g fill="#fff"><path d="M318 446h62l-10 14h-42zM902 440h54l-9 12h-36z" /><path d="M346 442V376l28 62zM342 442V388l-20 50zM926 437V382l24 52z" /></g>
      <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"><path d="M250 150q12-12 22 0 10-12 22 0M330 108q9-9 17 0 8-9 17 0M880 138q12-12 22 0 10-12 22 0" /></g>
    </svg>
    <div><h1>{titre}</h1><p>{sousTitre}</p></div></header>;
}
export function Cadran({ lettre }: { lettre: string }) {
  return <svg className="cadran" viewBox="0 0 160 130" aria-hidden="true">{Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * PI2 - Math.PI / 2; return <line key={i} x1={80 + Math.cos(a) * 50} y1={65 + Math.sin(a) * 50} x2={80 + Math.cos(a) * 57} y2={65 + Math.sin(a) * 57} />; })}<circle cx="80" cy="65" r="57" /><text x="80" y="66" textAnchor="middle" dominantBaseline="central">{lettre}</text></svg>;
}

// Affiche officielle, gardée dans le dossier privé. Le titre est déjà dans l'image.
export function AffichePrivee({ chemin, titre, sousTitre }: { chemin: string; titre: string; sousTitre: string }) {
  const [url, setUrl] = useState(''), [rate, setRate] = useState(false);
  useEffect(() => { let u = '', actif = true; setRate(false); api.affiche(chemin).then((b) => { if (actif) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => { if (actif) setRate(true); }); return () => { actif = false; if (u) URL.revokeObjectURL(u); }; }, [chemin]);
  if (rate) return <Affiche titre={titre} sousTitre={sousTitre} />;
  return <header className="affiche officielle">{url ? <img src={url} alt={titre} /> : <span className="vide" />}<div><p>{sousTitre}</p></div></header>;
}
export async function reduireImage(f: File): Promise<Blob> {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode();
    const r = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * r); c.height = Math.round(i.height * r);
    const g = c.getContext('2d')!; g.fillStyle = '#04182a'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    return await new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('Image illisible.'))), 'image/jpeg', 0.88));
  } catch { throw new Error('Cette image ne peut pas être lue.'); } finally { URL.revokeObjectURL(u); }
}
