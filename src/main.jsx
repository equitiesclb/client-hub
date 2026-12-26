import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/familjen-grotesk';
import './index.css';
import App from './App.jsx';

const c = __CLIENT__;
document.title = `${c.name} (ASX: ${c.ticker}) · Equities Club`;
const root = document.documentElement.style;
root.setProperty('--ink', c.brand.ink);
root.setProperty('--accent', c.brand.accent);
root.setProperty('--deep', c.brand.deep || c.brand.ink);
root.setProperty('--positive', c.brand.positive);
root.setProperty('--negative', c.brand.negative);

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
