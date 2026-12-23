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
    [id('3')]: [bread('Warm, garlicky bread to scoop up the last of that cheese.'), coldCoffee('Something cold and smooth beside a rich, baked macaroni.')],
    [id('x9')]: [bread('Warm garlic sourdough, perfect for the last of the cheese sauce.'), coldCoffee('Cold and smooth, a nice break from the creamy sauce.')],
    [id('x10')]: [bread('The garlic cream is made for tearing bread into.'), coldCoffee('Cold and smooth beside a warm, creamy pasta.')],
    [id('x11')]: [wedges('Crisp, smoky wedges next to the soft mash and roast chicken.'), coldCoffee('A cool, creamy sip with the warm roast.')],
    [id('x12')]: [wedges('Smoky, crisp wedges are easy to share alongside a pizza.'), coldCoffee('Chilled and creamy, lovely with a hot, thin crust pizza.')],
    [id('x13')]: [wedges('Something crisp and smoky next to the soft, buttery fish.'), coldCoffee('A cool, creamy sip to go with the lemon butter.')],
  },
  drinks: [id('x17'), id('x16')],
  sides: [id('x5'), id('x6')],
  desserts: [id('4'), id('2'), id('x14'), id('x15')],
  neverSay: ['cheap', 'upsell', 'combo deal'],
  retriesAfterNo: 1,
  dessertDelayMin: 15,
};
