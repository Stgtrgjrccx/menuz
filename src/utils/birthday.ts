/** Birthday helpers shared by the customer and restaurant apps. Pure functions, no network. */

export const DEFAULT_BIRTHDAY_MESSAGE = 'Happy birthday, {name}! Come and celebrate with us today.';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Indian mobile -> "91XXXXXXXXXX", or null when it is not a valid Indian mobile. */
export function normalizeIndianPhone(raw: string): string | null {
  let d = (raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? '91' + d : null;
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const DIM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isValidBirthday(day: number, month: number): boolean {
  if (!Number.isInteger(day) || !Number.isInteger(month)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= DIM[month - 1];
}

export interface YMD { y: number; m: number; d: number }

/** Calendar date in India for the given moment. */
export function istDate(now: Date): YMD {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

/** Days from `from` to the next birthday (0 = today). 29 Feb counts as 28 Feb in non-leap years. */
export function daysUntilBirthday(day: number, month: number, from: YMD): number {
  const start = Date.UTC(from.y, from.m - 1, from.d);
  const target = (year: number) => {
    const d = month === 2 && day === 29 && !isLeap(year) ? 28 : day;
    return Date.UTC(year, month - 1, d);
  };
  let t = target(from.y);
  if (t < start) t = target(from.y + 1);
  return Math.round((t - start) / 86400000);
}

export function fillBirthdayMessage(template: string, guestName: string): string {
  const first = (guestName || '').trim().split(/\s+/)[0] || 'there';
  const t = (template || '').trim() || DEFAULT_BIRTHDAY_MESSAGE;
  return t.split('{name}').join(first);
}

export function whatsappLink(phone91: string, text: string): string {
  return `https://wa.me/${phone91}?text=${encodeURIComponent(text)}`;
}

export function formatBirthday(day?: number | null, month?: number | null): string {
  if (!day || !month || month < 1 || month > 12) return '';
  return `${day} ${MONTHS[month - 1]}`;
}

/** Error text for the sign-up extras, or null when fine. Birthday is optional but must be complete and real. */
export function validateSignupExtra(e: { phone: string; birthDay?: number; birthMonth?: number }): string | null {
  if (!e.phone.trim()) return 'Enter your mobile number.';
  if (!normalizeIndianPhone(e.phone)) return 'Enter a valid 10-digit mobile number.';
  const hasD = !!e.birthDay, hasM = !!e.birthMonth;
  if (hasD !== hasM) return 'Pick both the day and the month, or leave birthday blank.';
  if (hasD && !isValidBirthday(e.birthDay as number, e.birthMonth as number)) return 'That date does not exist.';
  return null;
}
