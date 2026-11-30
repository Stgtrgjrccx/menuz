/**
 * The diner's Menuz profile, kept on this phone.
 *
 * The profile id is built from the mobile number, so the same person gets the same id on every
 * phone. Orders are stamped with it; once orders sync to the server, the leaderboard counts a
 * diner's visits across all their devices. The phone number itself is never shown to anyone.
 */
export interface DinerProfile {
  id: string;
  name: string;
  phone: string;
}

const KEY = 'menuz_diner_profile_v1';

export const dinerIdFromPhone = (phone: string): string => `diner-${phone.replace(/\D/g, '').slice(-10)}`;

export function getDinerProfile(): DinerProfile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && p.id && p.name ? (p as DinerProfile) : null;
  } catch {
    return null;
  }
}

export function saveDinerProfile(name: string, phone: string): DinerProfile | null {
  const digits = phone.replace(/\D/g, '').slice(-10);
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length < 2 || digits.length !== 10) return null;
  const profile: DinerProfile = { id: dinerIdFromPhone(digits), name: clean, phone: digits };
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {}
  return profile;
}

/** "Aarav Kulkarni" -> "Aarav K." (only a first name and last initial are ever shown). */
export function publicDinerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] || 'Diner';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
