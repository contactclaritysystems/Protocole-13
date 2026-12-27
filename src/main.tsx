import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
try { const t = localStorage.getItem('p13-theme'); if (t) document.documentElement.dataset.theme = t; } catch { /* thème de l'appareil */ }
createRoot(document.getElementById('app')!).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
