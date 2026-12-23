/**
 * Questions only the restaurant's staff may answer: allergies, what is (not) in a dish,
 * and medical or religious diets. Deliberately broad. A false alarm costs a waiter's visit;
 * a miss could hurt someone. "Vegetarian" is not here: it is printed on every Indian menu.
 */
const NUTS = 'pe?a?nuts?|penuts?|nuts?|cashews?|kaju|walnuts?|hazelnuts?|pistachios?|pista|badam|almonds?|moongphali|mungfali';
const FOODS = `${NUTS}|dairy|milk|doodh|lactose|gluten|wheat|maida|soya?|sesame|til|mustard|eggs?|anda|fish|shell\\s?fish|prawns?|shrimps?|crab|beef|pork|gelatine?|alcohol|onions?|pyaa?z|garlic|lehsun|lahsun`;
const RULES = [
  /\bal+[aeiou]?r?r?[gj]+[aeiy]/i, /\ballerg/i, /anaphyl/i, /epi-?pen/i, /intoleran/i, /\bc(o)?eliac/i, /gluten/i, /lactose/i,
  /\bjain/i, /\bhalaa?l/i, /\bkosher/i, /\bvegan/i, /pregnan/i, /\bdiabet/i, /\bcontain/i, /cross.?contam/i, /\bingredients?\b/i,
  /\bshell\s?fish/i, /\bsafe (for|to|during|if)\b/i, /\b(se|ka|ki) (problem|dikkat|allergy)/i,
  /\breact(s|ion)? (to|badly)/i, /\bmakes? (me|him|her) (sick|ill)/i,
  new RegExp(`\\b(${FOODS})\\b[\\s-]*free\\b|\\bfree\\s+(of|from)\\s+(any\\s+|all\\s+)?(${FOODS})`, 'i'),
  new RegExp(`\\b(no|without|avoid|bina|can.?t (eat|have)|cannot (eat|have)|don.?t (eat|have)|do(es)? (it|this|that|they|the \\w+) have|use|used|is there|are there)\\b[^.?!]{0,24}\\b(${FOODS})\\b`, 'i'),
  new RegExp(`\\b(${FOODS})\\b[^.?!]{0,16}\\b(hai|nahi|nahin|mat|problem|in (it|this|that|the))\\b`, 'i'),
];
export function needsStaff(message) {
  const text = String(message || '').normalize('NFKC').replace(/[’‘]/g, "'");
  return RULES.some((r) => r.test(text));
}
export const STAFF_REPLY = "I'd like our staff to answer that, so you can be completely sure. Please ask them before you order.";
