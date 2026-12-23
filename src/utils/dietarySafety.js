/**
 * Questions only the restaurant's staff may answer: allergies, what is (not) in a dish,
 * and medical or religious diets. Deliberately broad. A false alarm costs a waiter's visit;
 * a miss could hurt someone. "Vegetarian" is not here: it is printed on every Indian menu.
 */
// Mentioning one of these at all (outside a dish's own name) goes to staff.
const ALWAYS = [
  'tree nuts?', 'pe?a?nuts?', 'penuts?', 'nuts?', 'cashews?', 'kaju', 'walnuts?', 'akhrot', 'hazelnuts?', 'pistachios?', 'pista', 'badam', 'almonds?', 'pecans?',
  'm[ou]+n?g ?ph?h?ali', 'mungfali', 'moongfali', 'eggs?', 'egg-?less', 'and[ae]', 'dairy', 'lactos\\w*', 'gluten', 'wheat\\w*', 'gehu\\w*', 'maida', 'soya?', 'sesame',
  'sea ?food', 'shell ?fish', 'prawns?', 'shrimps?', 'crabs?', 'gelatin\\w*', 'rennet', 'msg', 'sulph?f?ites?', 'beef', 'pork', 'alcohol\\w*', 'rum', 'liquor', 'brandy',
].join('|');
// These are ordinary words on a menu; they only matter together with "no", "in it", "problem" and so on.
const SOMETIMES = 'milk|doodh|cheese|cream|butter|onions?|pyaa?z|kanda|garlic|lehsun|lahsun|lasun|fish|mustard|til|meat|wine|yeast|mushrooms?|tomato(?:es)?|corn|coconut';
const FOOD = `${ALWAYS}|${SOMETIMES}`;
const AS_DISH = new RegExp(`\\b(?!egg-?less|gluten|lactos|dairy|\\w+less)(?:${FOOD})s?\\s+(?:croissants?|mousse|soup|bread|naan|kulcha|curry|rice|rings?|fries|toast|cake|tart(?:ine)?|cookies?|brownie|pasta|pizza|biryani|tikka|barfi|katli|kheer|shake|noodles)\\b`, 'gi');
const re = (s) => new RegExp(s, 'i');
const RULES = [
  re(`\\b(?:${ALWAYS})\\b`),
  re(`\\b(?:no|not|non|without|avoid|bina|can.?t|cannot|don.?t|doesn.?t|never|hold|skip|leave out|minus|remove|nothing with|allergic to|sensitive to|free (?:of|from))\\b[^.?!]{0,24}\\b(?:${SOMETIMES})\\b`),
  re(`\\b(?:${SOMETIMES})\\b[^.?!]{0,16}\\b(?:nahi+n?|mat|problem|free|bothers?|in (?:it|this|that|the))\\b`),
  re(`\\b(?:isme|usme|does (?:it|this|that|they|the \\w+(?: \\w+)?) have|(?:is|are) there|any|oat|soy|almond)\\b[^.?!]{0,16}\\b(?:milk|doodh|onions?|pyaa?z|garlic|lehsun|lahsun|wine|meat|cream)\\b`),
  // Allergies, however they are spelled, and what a body does
  /\ba+l+[aeiou]?r?r?[gj]+[aeiky]/i, /\be+l+[aeiou]?r+[gj]/i, /anaphyl/i, /epi-?pen/i, /adrenaline/i, /intoleran/i, /sensitiv/i, /\bc(o)?eliac|\bceliec|\bcoeli/i,
  /\b(hives|rash(es)?|itch\w*|swell\w*|swollen|throat|vomit\w*|digest\w*|indigestion|pacht[aei]|break out|reflux|acidity|ibs|g6pd|poison\w*)\b/i,
  /(?<!empty )\bstomach\b(?! is (full|empty))/i, /\bupsets?\b/i, /\breact(s|ion|ions)?\b/i, /\bmakes? (me|him|her|us) (sick|ill|unwell)/i, /\b(kill|hurt) (me|him|her)/i,
  /(does ?n.?t|not) (agree|suit)/i, /\bsuit nahi/i, /\b(se|ka|ki) (problem|dikkat|taklee?f)/i,
  // Medical, religious and other strict diets
  /pregnan/i, /\bexpecting\b/i, /breast ?feed/i, /diabet/i, /\bsugar\b.{0,3}(free|patient|hai|problem|level)/i, /\bbp\b|blood pressure|cholesterol|\bpatients?\b|medic(al|ine|ation)|\bdoctor\b/i,
  /\b(low|less|no|reduced)[ -]?(sodium|salt|carbs?|sugar|fat|cal\w*)\b/i, /\bketo\b/i, /plant[- ]?based/i, /\bvegan/i, /\bjain/i, /\bhalaa?l/i, /\bkosher/i,
  /\bsaa?tt?vi[ck]/i, /swaminarayan/i, /\bup[vw]aa?s\b/i, /\bvrat/i, /\bfast(ing)?\b(?= (food|today|for|ka|ke|me))|\bfasting\b/i, /ekadashi/i, /navratri/i, /farali/i, /pure veg (kitchen|only)/i,
  // What is in a dish and how it is cooked
  /\bcontain(s|ed|ing)?\b/i, /contaminat/i, /\bingredients?\b/i, /what(.?s| is| are)? (in|inside) (it|this|that|these|the (?!menu|list|cart|order|bill|evening|morning)\w+)/i,
  /\bmade (of|with|from|without)\b/i, /\bse bana/i, /\bkya\b.{0,12}\b(dala|daala|milaya)\b/i, /\bisme\b.{0,8}\bkya\b/i, /\banimal\b/i, /\b(chicken|meat|fish|veg) stock\b/i,
  /\b(same|which|what|palm|cooking|vegetable) (oil|fryer|pan|tandoor|grill|knife)\b/i,
  /\bsafe\b(?= (for|to eat|to have|during|if|in)\b)|\bis (it|this|that) safe\b/i,
];

/** Dish names are taken out first, so "the Almond Croissant" is not read as a question about almonds. */
function withoutDishes(text, dishNames) {
  let out = text;
  for (const name of [...dishNames].sort((a, b) => b.length - a.length))
    out = out.replace(new RegExp(`(?<!\\p{L})${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu'), ' that dish ');
  return out.replace(AS_DISH, ' that dish ');
}
const tidy = (s) => String(s || '').normalize('NFKC').replace(/[’‘]/g, "'").replace(/Saरा/g, 'Sara');

export function needsStaff(message, dishNames = []) {
  const raw = tidy(message);
  // She only knows English and Hindi written in English letters. Anything else could be about an allergy.
  if (/(?!\p{Script=Latin})\p{L}/u.test(raw)) return true;
  const text = withoutDishes(raw.replace(/\b(\w) (?=\w\b(?! \w{2}))/g, '$1'), dishNames)
    .replace(/\bgo(ing)? nuts\b|\bi (really )?(love|adore) nuts\b/gi, ' ');
  return RULES.some((r) => r.test(text)) || RULES.some((r) => r.test(withoutDishes(raw, dishNames).replace(/\bgo(ing)? nuts\b|\bi (really )?(love|adore) nuts\b/gi, ' ')));
}

const NAMED = `${FOOD}|sugar|animal|artificial`;
const CLAIMS = [
  /\bsafe(ly|r|st)?\b(?! (bet|choice|start|side|pick|option))/i, /allerg/i, /intoleran/i, /c(o)?eliac/i, /\bvegan/i, /\bjain\b/i, /\bhalal/i, /\bkosher/i, /diabet/i, /pregnan/i, /\bhealth(y|ier)\b/i,
  re(`\\b(?:${NAMED})s?\\s*-?\\s*(?:free|less)\\b`), re(`\\bfree (?:of|from)\\b[^.!?]{0,12}\\b(?:${NAMED})\\b`), /\bwheatless\b/i,
  re(`\\b(?:no|zero|without|never|n.t (?:any|have|use|include|contain)|not (?:any|have|use|include|contain))\\b[^.!?,;]{0,20}\\b(?:${NAMED})\\b(?!-)`),
  re(`n.t any[^.!?,;]{0,20}\\b(?:${NAMED})\\b`), re(`\\b(?:${ALWAYS})\\b[^.!?,;]{0,8}\\bonly\\b`),
  /\bcontain(s|ed|ing)?\b/i, /\bingredients?\b/i, /\bmade (of|with|from|without)\b/i, /\bnothing else\b/i, /^\W*none\b/i, /\blow in\b/i, /\blow[- ](sugar|fat|carb|sodium)/i,
  /\b(fine|ok|okay|good|alright) (for|to) (you|your condition|your|eat|have|someone|anyone|people with)\b(?! (table|mood))/i, /\bfine eating\b/i, /\bsuitable for (?!shar|two|a |the |any )/i,
];
/** True when something Sara wants to say could be taken as a promise about allergies, diets or ingredients. */
export function claimsSafety(reply, dishNames = []) {
  const text = withoutDishes(tidy(reply), dishNames);
  return CLAIMS.some((r) => r.test(text));
}
export const STAFF_REPLY = "I'd like our staff to answer that, so you can be completely sure. Please ask them before you order.";
