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

export async function signUpDiner(name: string, email: string, password: string): Promise<AuthResult> {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  const mail = normEmail(email);
  if (cleanName.length < 2) return { ok: false, error: 'Please enter your name.' };
  if (!validEmail(mail)) return { ok: false, error: 'Please enter a valid email address.' };
  if (password.length < 6) return { ok: false, error: 'Choose a password with at least 6 characters.' };
  const accounts = readAccounts();
  if (accounts[mail]) return { ok: false, error: 'There is already an account with this email. Please sign in.' };
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  accounts[mail] = { name: cleanName, salt, hash: await hashPassword(password, salt) };
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    return { ok: false, error: 'Could not save your account on this phone.' };
  }
  const profile: DinerProfile = { id: await dinerIdFromEmail(mail), name: cleanName, email: mail };
  localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
  return { ok: true, profile };
}

export async function signInDiner(email: string, password: string): Promise<AuthResult> {
  const mail = normEmail(email);
  const acc = readAccounts()[mail];
  if (!acc) return { ok: false, error: 'No account found for this email on this phone. Please sign up.' };
  if ((await hashPassword(password, acc.salt)) !== acc.hash) return { ok: false, error: 'That password is not right.' };
  const profile: DinerProfile = { id: await dinerIdFromEmail(mail), name: acc.name, email: mail };
  localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
  return { ok: true, profile };
}

export function signOutDiner(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {}
}

/** "Aarav Kulkarni" -> "Aarav K." (only a first name and last initial are ever shown). */
export function publicDinerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] || 'Diner';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
