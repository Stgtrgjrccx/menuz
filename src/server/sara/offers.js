/** Decides what Sara may suggest next. No language model here: the restaurant's own ranking decides. */
const WHY = {
  drink: 'Something nice to sip alongside.',
  side: 'Easy to share across the table.',
  dessert: 'A lovely way to finish the meal.',
};

export function nextOffer({ menu, blueprint, cart = [], declined = [], declineCount = 0, moment = 'chat', profile = {} }) {
  if (!cart.length || declineCount > blueprint.retriesAfterNo) return null;
  const byId = new Map(menu.map((d) => [d.id, d]));
  const inCart = new Set(cart.map((c) => c.id));
  const kinds = new Set(cart.map((c) => byId.get(c.id)?.kind));
  const ranked = (list, kind) => list.map((id) => ({ id, why: WHY[kind] }));

  const drinks = ranked(blueprint.drinks, 'drink');
  const desserts = ranked(blueprint.desserts, 'dessert');
  const candidates =
    moment === 'served' || moment === 'checkout'
      ? [...desserts, ...drinks]
      : [...cart.flatMap((c) => blueprint.pairings[c.id] || []), ...drinks, ...ranked(blueprint.sides, 'side')];

  const pick = candidates.find(({ id }) => {
    const dish = byId.get(id);
    return dish && !inCart.has(id) && !declined.includes(id) && !kinds.has(dish.kind) && !(profile.veg === true && !dish.veg);
  });
  return pick ? { ...pick, moment } : null;
}
