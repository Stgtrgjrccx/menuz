/** Plain, honest review drafts built only from what the diner tapped. */
export interface ReviewTag {
  id: string;
  label: string;
  /** A sentence that goes into the draft. */
  phrase: string;
}

export const GENERIC_TAGS: ReviewTag[] = [
  { id: 'food', label: 'Great food', phrase: 'The food was fresh, full of flavour and nicely presented.' },
  { id: 'staff', label: 'Friendly staff', phrase: 'The staff were warm and attentive.' },
  { id: 'ambience', label: 'Lovely ambience', phrase: 'The ambience was relaxed and welcoming.' },
  { id: 'fast', label: 'Quick service', phrase: 'Service was quick, even when it got busy.' },
  { id: 'value', label: 'Good value', phrase: 'It felt like great value for the quality.' },
  { id: 'clean', label: 'Clean and tidy', phrase: 'Everything was clean and well kept.' },
  { id: 'family', label: 'Great for family', phrase: 'It was a lovely spot to bring the family.' },
  { id: 'date', label: 'Perfect for a date', phrase: 'It made for a really nice evening out.' },
  { id: 'menu', label: 'Great menu choice', phrase: 'The menu had plenty of interesting choices.' },
  { id: 'portion', label: 'Generous portions', phrase: 'The portions were generous and satisfying.' },
  { id: 'drinks', label: 'Lovely drinks', phrase: 'The drinks were just as good as the food.' },
  { id: 'dessert', label: 'Dessert was a treat', phrase: 'Dessert was a sweet way to finish the meal.' }
];

export function dishTags(dishNames: string[]): ReviewTag[] {
  return dishNames.slice(0, 3).map((n, i) => ({ id: `dish-${i}`, label: n, phrase: `The ${n} was a real highlight.` }));
}

const OPENERS = [
  (n: string) => `Had a lovely meal at ${n}.`,
  (n: string) => `Really enjoyed our visit to ${n}.`,
  (n: string) => `A great experience at ${n}.`
];
const CLOSERS = [
  'Would happily come back.',
  'Definitely recommend it.',
  'Looking forward to our next visit.'
];

export function buildReview(restaurantName: string, tags: ReviewTag[], variation: number): string {
  const v = Math.abs(variation);
  const opener = OPENERS[v % OPENERS.length](restaurantName);
  const closer = CLOSERS[(v + 1) % CLOSERS.length];
  const ordered = tags.length > 1 && v % 2 === 1 ? [...tags].reverse() : tags;
  return [opener, ...ordered.map((t) => t.phrase), closer].join(' ');
}
