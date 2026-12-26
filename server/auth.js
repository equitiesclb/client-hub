import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const COOKIE = 'ec_hub';
const DAYS = 30;

const secret = () => {
  const s = process.env.SESSION_SECRET || process.env.DASHBOARD_PASSWORD;
  if (!s) throw new Error('DASHBOARD_PASSWORD is not set');
  return createHash('sha256').update(`ec-hub:${s}`).digest();
};
const sign = v => createHmac('sha256', secret()).update(v).digest('base64url');
const same = (a, b) => { const x = createHash('sha256').update(String(a)).digest(); const y = createHash('sha256').update(String(b)).digest(); return timingSafeEqual(x, y); };

export function checkLogin(client, username, password) {
  const pass = process.env.DASHBOARD_PASSWORD;
  if (!pass) return false;
  const user = (process.env.DASHBOARD_USERNAME || client.username || client.ticker).toLowerCase();
  const name = String(username || '').trim().toLowerCase();
  // The Equities Club team signs in with its own password and gets the Check posts page as well.
  const teamPass = process.env.TEAM_PASSWORD;
  if (teamPass && same(name, (process.env.TEAM_USERNAME || 'ec').toLowerCase()) & same(password || '', teamPass)) return 'team';
  return same(name, user) & same(password || '', pass) ? 'client' : false;
}

export function sessionCookie(client, role = 'client') {
  const body = `${client.slug}.${Date.now() + DAYS * 86400000}.${role}`;
  const secure = process.env.VERCEL ? ' Secure;' : '';
  return `${COOKIE}=${body}.${sign(body)}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${DAYS * 86400}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function isAuthed(req, client) {
  try {
    const raw = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(`${COOKIE}=`));
    if (!raw) return false;
    const [slug, exp, role, sig] = raw.slice(COOKIE.length + 1).split('.');
    if (slug !== client.slug || Number(exp) < Date.now() || !sig) return false;
    return same(sig, sign(`${slug}.${exp}.${role}`)) ? role : false;
  } catch { return false; }
}
