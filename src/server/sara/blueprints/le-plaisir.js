// Sample answers written for the trial. Replaced by the restaurant's own questionnaire answers.
const id = (n) => `item-le-plaisir-${n}`;
const bread = (why) => ({ id: id('x5'), why });
const wedges = (why) => ({ id: id('x6'), why });
const coldCoffee = (why) => ({ id: id('x17'), why });

export default {
  slug: 'le-plaisir',
  restaurantName: 'Le Plaisir',
  facts: [
    'A relaxed European bistro and patisserie on Prabhat Road, Pune, opened in 2012.',
    'It began as a tiny bistro on Bhandarkar Road and later moved to a bigger home on Prabhat Road.',
    'The chef and owner is Siddharth Mahadik, who trained at Le Cordon Bleu.',
    'Guests come for the sourdough cheese bread, the three cheese pasta and the espresso panna cotta.',
  ],
  popular: [id('x5'), id('x9'), id('4')],
  light: [id('x8'), id('x13'), id('x7')],
  rich: [id('x9'), id('3'), id('x11')],
  pairings: {
    [id('3')]: [bread('Warm, for the cheese sauce'), coldCoffee('Cool beside a rich dish')],
    [id('x9')]: [bread('Warm, for the cheese sauce'), coldCoffee('Cool beside a creamy pasta')],
    [id('x10')]: [bread('Made for the garlic cream'), coldCoffee('Cool beside a creamy pasta')],
    [id('x11')]: [wedges('Crisp beside the soft mash'), coldCoffee('Cool beside the warm roast')],
    [id('x12')]: [wedges('Smoky, crisp and easily shared'), coldCoffee('Chilled, beside a hot pizza')],
    [id('x13')]: [wedges('Crisp beside the buttery fish'), coldCoffee('Cool beside the lemon butter')],
  },
  // One short line for each dish card.
  lines: {
    [id('1')]: 'Creamy goat cheese, figs, honey',
    [id('2')]: 'Silky dark chocolate, hazelnut crunch',
    [id('3')]: 'Baked, with a truffle finish',
    [id('4')]: 'Silky cream, double espresso',
    [id('x5')]: 'Three cheeses, garlic butter',
    [id('x6')]: 'Crisp, smoky, with aioli',
    [id('x7')]: 'Slow cooked, gruyere crouton',
    [id('x8')]: 'Garlic mushrooms on toasted baguette',
    [id('x9')]: 'Penne in three creamy cheeses',
    [id('x10')]: 'Ribbon pasta in garlic cream',
    [id('x11')]: 'Roast chicken, soft buttery mash',
    [id('x12')]: 'Thin crust, tomato, fresh basil',
    [id('x13')]: 'Golden fish, lemon butter',
    [id('x14')]: 'Coffee, cocoa, mascarpone',
    [id('x15')]: 'Flaky, with almond cream',
    [id('x16')]: 'Double espresso, velvety milk',
    [id('x17')]: 'Chilled coffee with ice cream',
  },
  drinks: [id('x17'), id('x16')],
  // What she asks when a guest has seen every one of these and still can't decide.
  choose: {
    drink: { ids: [id('x16'), id('x17')], ask: 'Would you prefer hot or cold?', chips: ['Something hot', 'Something cold'] },
  },
  sides: [id('x5'), id('x6')],
  desserts: [id('4'), id('2'), id('x14'), id('x15')],
  neverSay: ['cheap', 'upsell', 'combo deal'],
  retriesAfterNo: 1,
  dessertDelayMin: 15,
};
