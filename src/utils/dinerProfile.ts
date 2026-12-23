/**
 * The diner's Menuz account.
 *
 * Sign up / sign in with an email and password. The account id is built from the email, so
 * once accounts live on the server the same person gets the same id on every phone, and the
 * leaderboard can count their visits across all devices. Orders are stamped with that id.
 *
 * TODAY accounts are kept on this phone only (there is no account server yet): the password is
 * never stored, only a salted hash, but signing in on a different phone needs the server.
 * Nobody ever sees another diner's email; the board shows first name + last initial only.
 */
import { sbc } from '../lib/guestClient';
import { validateSignupExtra } from './birthday';

export interface DinerProfile {
  id: string;
  name: string;
  email: string;
}

interface StoredAccount {
  name: string;
  salt: string;
  hash: string;
}

const SESSION_KEY = 'menuz_diner_profile_v2';
const ACCOUNTS_KEY = 'menuz_diner_accounts_v1';

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const normEmail = (e: string) => e.trim().toLowerCase();
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' },
    key,
    256
  );
  return toHex(bits);
}

export const dinerIdFromEmail = async (email: string): Promise<string> => `diner-${(await sha256Hex(normEmail(email))).slice(0, 16)}`;

const readAccounts = (): Record<string, StoredAccount> => {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '{}');
  } catch {
    return {};
  }
};

export function getDinerProfile(): DinerProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && p.id && p.name && p.email ? (p as DinerProfile) : null;
  } catch {
    return null;
  }
}

export type AuthResult = { ok: true; profile: DinerProfile } | { ok: false; error: string };

const announce = () => { try { window.dispatchEvent(new Event('menuz-guest-changed')); } catch { /* not in a browser */ } };
const cache = (p: DinerProfile | null) => {
  try { if (p) localStorage.setItem(SESSION_KEY, JSON.stringify(p)); else localStorage.removeItem(SESSION_KEY); } catch { /* private mode */ }
};
const friendly = (m: string) =>
  /invalid login/i.test(m) ? 'That email or password is not right.'
  : /already registered|already been registered/i.test(m) ? 'There is already an account with this email. Please sign in.'
  : /rate limit|too many/i.test(m) ? 'Too many tries. Please wait a minute and try again.'
  : /network|fetch/i.test(m) ? 'Could not reach Menuz. Check your internet and try again.'
  : m;

async function toProfile(email: string, name: string): Promise<DinerProfile> {
  return { id: await dinerIdFromEmail(email), name, email };
}

/** Account lives on the Menuz server, so it follows the guest to any phone. */
export interface SignupExtra { phone: string; birthDay?: number; birthMonth?: number }

/** Save my mobile number and birthday on the Menuz server. Returns an error text, or null when saved. */
export async function saveMyContact(extra: SignupExtra): Promise<string | null> {
  const bad = validateSignupExtra(extra);
  if (bad) return bad;
  const { error } = await sbc.rpc('guest_update_profile', { p_phone: extra.phone, p_birth_day: extra.birthDay ?? null, p_birth_month: extra.birthMonth ?? null });
  return error ? friendly(error.message) : null;
}

export async function loadMyContact(): Promise<{ phone?: string; birth_day?: number; birth_month?: number } | null> {
  const { data, error } = await sbc.rpc('guest_my_profile');
  return error ? null : ((data || {}) as { phone?: string; birth_day?: number; birth_month?: number });
}

export async function signUpDiner(name: string, email: string, password: string, extra: SignupExtra): Promise<AuthResult> {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  const mail = normEmail(email);
  if (cleanName.length < 2) return { ok: false, error: 'Please enter your name.' };
  if (!validEmail(mail)) return { ok: false, error: 'Please enter a valid email address.' };
  if (password.length < 6) return { ok: false, error: 'Choose a password with at least 6 characters.' };
  const bad = validateSignupExtra(extra);
  if (bad) return { ok: false, error: bad };
  const { data, error } = await sbc.auth.signUp({ email: mail, password, options: { data: { name: cleanName } } });
  if (error) return { ok: false, error: friendly(error.message) };
  let session = data.session;
  if (!session) {
    const again = await sbc.auth.signInWithPassword({ email: mail, password });
    session = again.data.session;
    if (!session) {
      return { ok: false, error: data.user?.identities?.length === 0
        ? 'There is already an account with this email. Please sign in.'
        : 'Almost there: we sent you an email. Confirm it, then sign in.' };
    }
  }
  await sbc.rpc('guest_ensure', { p_name: cleanName });
  const saved = await saveMyContact(extra);
  if (saved) return { ok: false, error: `Your account is created, but we could not save your number (${saved}) Please sign in and add it in your profile.` };
  const profile = await toProfile(mail, cleanName);
  cache(profile); announce();
  return { ok: true, profile };
}

export async function signInDiner(email: string, password: string): Promise<AuthResult> {
  const mail = normEmail(email);
  if (!validEmail(mail)) return { ok: false, error: 'Please enter a valid email address.' };
  const { data, error } = await sbc.auth.signInWithPassword({ email: mail, password });
  if (error || !data.user) return { ok: false, error: friendly(error?.message || 'Could not sign in.') };
  const name = String(data.user.user_metadata?.name || mail.split('@')[0]);
  await sbc.rpc('guest_ensure', { p_name: name });
  const profile = await toProfile(mail, name);
  cache(profile); announce();
  return { ok: true, profile };
}

export function signOutDiner(): void {
  cache(null);
  sbc.auth.signOut().catch(() => {});
  announce();
}

// Keep the quick on-phone copy in step with the real sign-in (expired, signed out elsewhere, restored on load).
if (typeof window !== 'undefined') {
  sbc.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') { if (getDinerProfile()) { cache(null); announce(); } return; }
    if (session?.user?.email && !getDinerProfile()) {
      const mail = normEmail(session.user.email);
      const name = String(session.user.user_metadata?.name || mail.split('@')[0]);
      toProfile(mail, name).then((p) => { cache(p); announce(); });
    }
  });
}

/** "Aarav Kulkarni" -> "Aarav K." (only a first name and last initial are ever shown). */
export function publicDinerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] || 'Diner';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
