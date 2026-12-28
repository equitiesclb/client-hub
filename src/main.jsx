import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/libre-franklin';
import './index.css';

// The build carries a default client. The server then says which client this web address belongs to,
// and the rest of the app loads after that so every screen sees the right name, logo and colours.
let c = __CLIENT__;
try { const r = await fetch('/api/client'); if (r.ok) c = await r.json(); } catch { /* keep the default */ }
globalThis.__EC_CLIENT__ = c;
const { default: App } = await import('./App.jsx');

document.title = `${c.name} (ASX: ${c.ticker}) · Equities Club`;
const root = document.documentElement.style;
root.setProperty('--ink', c.brand.ink);
root.setProperty('--accent', c.brand.accent);
root.setProperty('--deep', c.brand.deep || c.brand.ink);
root.setProperty('--positive', c.brand.positive);
root.setProperty('--negative', c.brand.negative);

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
