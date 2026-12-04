/**
 * "About" and "Story" for each launch restaurant, written from public sources (press and the restaurants' own pages).
 * Where a name could not be confirmed it is left out rather than guessed. Each restaurant replaces this with its own
 * story when it signs up.
 */
export interface RestaurantStory {
  /** Two or three lines shown at the top of the menu. */
  about: string;
  /** Longer story paragraphs shown at the bottom of the menu. */
  story: string[];
  /** `photo` is filled in by the restaurant at sign-up. Until then an illustrated portrait is shown. */
  people: Array<{ role: string; name: string; note?: string; photo?: string }>;
  facts: Array<{ label: string; value: string }>;
}

export const RESTAURANT_STORIES: Record<string, RestaurantStory> = {
  'kayani-bakery': {
    about: 'A Parsi bakery in Pune’s Camp, open since the 1950s. Famous for its Shrewsbury biscuits, mawa cakes and Irani bakes, still run by the Kayani family.',
    story: [
      'Kayani Bakery opened in Camp in the mid-1950s, started by brothers of the Kayani family who had come to Pune from Iran. It grew from a small shop into one of the city’s best-loved landmarks.',
      'Its Shrewsbury biscuits are the star: buttery, crumbly, and baked in large batches every day. Along with mawa cakes, khari and savoury puffs, they draw queues that wind around the lane, especially in the evenings.',
      'Today the bakery is run by partners from the Kayani family, who work in shifts and still bake to the same old recipes.'
    ],
    people: [{ role: 'Family', name: 'The Kayani family', note: 'Founded by brothers from Iran; run today by family partners' }],
    facts: [{ label: 'Opened', value: '1950s, Camp' }, { label: 'Known for', value: 'Shrewsbury biscuits, mawa cake' }, { label: 'Style', value: 'Parsi / Irani bakery' }]
  },
  'le-plaisir': {
    about: 'A relaxed European bistro and patisserie on Prabhat Road with a monochrome interior and blackboard menus. Chef-led, with breads, pastas and desserts made fresh.',
    story: [
      'Le Plaisir began in 2012 as a tiny bistro on Bhandarkar Road, seating around twenty. It quickly built a loyal following and later moved to a much bigger home on Prabhat Road.',
      'The kitchen is led by its chef-owner, Siddharth Mahadik, who trained at Le Cordon Bleu and spent time cooking in Sydney before coming back to open his own place.',
      'Diners come for the sourdough cheese bread, the creamy three cheese pasta and the espresso panna cotta, in a room that stays calm, simple and unfussy.'
    ],
    people: [{ role: 'Chef & owner', name: 'Siddharth Mahadik', note: 'Le Cordon Bleu-trained' }],
    facts: [{ label: 'Opened', value: '2012' }, { label: 'Known for', value: 'Sourdough, pastas, panna cotta' }, { label: 'Style', value: 'European bistro & patisserie' }]
  },
  'toit-pune': {
    about: 'A lively craft brewpub known for beer brewed on site and woodfired pizzas. A relaxed place to settle in with friends.',
    story: [
      'Toit started in Bengaluru’s Indiranagar around 2010–11, set up by a group of close friends, including Sibi Venkataraju and Mukesh Tolani, who wanted to bring proper craft brewing to India.',
      'The brand took its time perfecting its beer and its culture in Bengaluru before opening in Pune.',
      'Today the Pune brewpub pours Toit’s house beers alongside woodfired pizzas, wings and nachos.'
    ],
    people: [{ role: 'Co-founders', name: 'Sibi Venkataraju, Mukesh Tolani and friends', note: 'Founded Toit in Bengaluru' }],
    facts: [{ label: 'Started', value: 'Bengaluru, 2010–11' }, { label: 'Known for', value: 'House-brewed beer, woodfired pizza' }, { label: 'Style', value: 'Brewpub' }]
  },
  'vaishali-restaurant': {
    about: 'A Pune institution on FC Road serving South Indian breakfast, dosas, chaat and filter coffee since the 1950s.',
    story: [
      'Vaishali was started by Jagannath Shetty, who came to Pune from Udupi as a teenager. He opened his first cafes on Fergusson College Road in the early 1950s.',
      'It became the meeting point for students, families and generations of Punekars, known for crisp dosas, sambar-rich idlis and its sev-potato-dahi puri.',
      'The same founder also opened the nearby Roopali restaurant on the same road.'
    ],
    people: [{ role: 'Founder', name: 'Jagannath Shetty', note: 'From Udupi, Karnataka' }],
    facts: [{ label: 'Opened', value: 'Early 1950s, FC Road' }, { label: 'Known for', value: 'Dosa, SPDP, filter coffee' }, { label: 'Style', value: 'South Indian' }]
  },
  'blue-tokai-coffee-roasters-koregaon-park': {
    about: 'Specialty coffee roasted in India and brewed fresh. A calm cafe for flat whites, cold brews and a light bite.',
    story: [
      'Blue Tokai was founded in 2013 by Matt Chitharanjan and Namrata Asthana, a husband and wife who moved from Chennai to Delhi and began roasting at home.',
      'Shivam Shahi later joined as a co-founder. The company roasts its own beans from estates across India and has grown into one of the country’s largest specialty coffee chains.',
      'This Koregaon Park cafe serves the same single-estate coffees, cold brews and fresh bakes.'
    ],
    people: [{ role: 'Co-founders', name: 'Matt Chitharanjan, Namrata Asthana', note: 'Shivam Shahi joined as co-founder' }],
    facts: [{ label: 'Founded', value: '2013' }, { label: 'Known for', value: 'Freshly roasted Indian coffee' }, { label: 'Style', value: 'Specialty coffee' }]
  },
  'paasha-jw-marriott': {
    about: 'A rooftop restaurant at JW Marriott Pune with sweeping views, modern North Indian cooking and guest-chef evenings.',
    story: [
      'Paasha sits on the 24th floor of JW Marriott Pune, on Senapati Bapat Road. It is known for its rooftop setting and its refined North Indian menu.',
      'Over the past year it has hosted guest-chef takeovers from well-known restaurants, including Indian Accent and Comorin.',
      'The hotel has said Paasha is taking a short pause while the dining experience is refreshed.'
    ],
    people: [],
    facts: [{ label: 'Where', value: '24th floor, JW Marriott Pune' }, { label: 'Known for', value: 'Rooftop dining, guest chefs' }, { label: 'Style', value: 'North Indian' }]
  },
  'chitale-bandhu-mithaiwale': {
    about: 'Pune’s most loved sweet shop since 1950. Home of the famous bakarwadi, shrikhand, mithai and snacks.',
    story: [
      'The Chitale family’s dairy business began in 1939. In 1950 brothers Raghunath (Bhausaheb) and Narsinha (Rajabhau) Chitale opened Chitale Bandhu Mithaiwale in Pune.',
      'The shop grew with its own sweets, milk products and snacks, and its bakarwadi became known across the country.',
      'Still family-run, it is a place every Punekar visits for festival sweets and everyday namkeen.'
    ],
    people: [{ role: 'Founders', name: 'Raghunath and Narsinha Chitale', note: 'Opened the shop in 1950' }],
    facts: [{ label: 'Opened', value: '1950, Pune' }, { label: 'Known for', value: 'Bakarwadi, shrikhand, mithai' }, { label: 'Style', value: 'Maharashtrian sweets' }]
  },
  'hotel-dehaati': {
    about: 'Authentic Kolhapuri thalis and fiery red and white rassa, brought from Kolhapur to Prabhat Road.',
    story: [
      'Dehaati started in Kolhapur, a city known for its bold, spicy cooking. The Prabhat Road outlet brings that tradition to Pune.',
      'The signature is the Kolhapuri thali, served with tambda (red) and pandhra (white) rassa, sukka, bhakri and a sweet.',
      'Expect rustic flavours and generous portions, in the style of a true Maharashtrian meal.'
    ],
    people: [],
    facts: [{ label: 'Origin', value: 'Kolhapur' }, { label: 'Known for', value: 'Kolhapuri thali, tambda rassa' }, { label: 'Style', value: 'Maharashtrian / Kolhapuri' }]
  },
  'effingut-brewerkz': {
    about: 'A craft brewery and brewpub in Koregaon Park, serving house beers, ciders and hearty bar food.',
    story: [
      'Effingut was started in 2014 by Manu Gulati. Its first brewpub in Koregaon Park is still called the brand’s mothership.',
      'It now brews at a central craft brewery in Koregaon Park and has grown to brewpubs across Pune and Mumbai.',
      'Its mango chilli cider and BBQ plates are crowd favourites.'
    ],
    people: [{ role: 'Founder', name: 'Manu Gulati' }],
    facts: [{ label: 'Started', value: '2014, Koregaon Park' }, { label: 'Known for', value: 'Craft beer, mango chilli cider' }, { label: 'Style', value: 'Brewpub & BBQ' }]
  },
  'elephant-co-baner': {
    about: 'An easygoing Baner spot for Asian plates, grills and craft beer.',
    story: [
      'Elephant & Co. in Baner serves a mix of Asian plates, grills and craft beer in a relaxed setting.',
      'The restaurant will add its own story, including its chef and owner, when it joins Menuz.'
    ],
    people: [],
    facts: [{ label: 'Where', value: 'Baner, Pune' }, { label: 'Known for', value: 'Asian grills, craft beer' }, { label: 'Style', value: 'Japanese & Asian' }]
  },
  'dohiti-art-cafe-patisserie': {
    about: 'A small Viman Nagar bakery known for sourdough, croissants and pastries baked fresh each day.',
    story: [
      'Dohiti was started in July 2021 in Viman Nagar by baker Geeta Pathak. It was meant to open in Bengaluru, but the pandemic changed her plans and she began in Pune instead.',
      'Her sourdough and viennoiserie quickly earned a loyal following of customers who notice the details.',
      'The shop keeps its menu small, baked fresh and consistent.'
    ],
    people: [{ role: 'Founder & baker', name: 'Geeta Pathak' }],
    facts: [{ label: 'Opened', value: 'July 2021, Viman Nagar' }, { label: 'Known for', value: 'Sourdough, croissants' }, { label: 'Style', value: 'Bakery & patisserie' }]
  },
  'cafe-paashh': {
    about: 'A calm garden cafe in a Kalyani Nagar bungalow serving mostly organic vegetarian food, with a small boutique next door.',
    story: [
      'Paashh is set inside a converted bungalow on a quiet Kalyani Nagar street, part cafe and part boutique.',
      'Its menu is largely organic and vegetarian, with a focus on fresh, simple cooking.',
      'The cafe will add its own founder’s story when it joins Menuz.'
    ],
    people: [],
    facts: [{ label: 'Where', value: 'Kalyani Nagar' }, { label: 'Known for', value: 'Organic vegetarian food' }, { label: 'Style', value: 'Garden cafe' }]
  },
  'malaka-spice': {
    about: 'A Pune favourite for South-East Asian cooking, from Thai curries to Vietnamese pho, in a leafy Koregaon Park setting.',
    story: [
      'Malaka Spice opened on 25 July 1997 in a small lane in Koregaon Park, started by Praful and Cheeru Chandawarkar. It gave Pune an alternative to the mostly Indian and Chinese menus of the time.',
      'Cheeru, a talented chef, and Praful travelled through South-East Asia collecting recipes. The restaurant later moved to Lane 5 and grew into several restaurants.',
      'The group grows many of its ingredients at its own farm outside Pune.'
    ],
    people: [{ role: 'Founders', name: 'Praful and Cheeru Chandawarkar', note: 'Cheeru is the chef' }],
    facts: [{ label: 'Opened', value: '25 July 1997' }, { label: 'Known for', value: 'Thai, Vietnamese, Malaysian' }, { label: 'Style', value: 'Pan-Asian' }]
  },
  'ukiyo': {
    about: 'Modern Japanese fine dining at The Ritz-Carlton, Pune, with sushi, sashimi and an omakase experience.',
    story: [
      'Ukiyo is the Japanese restaurant at The Ritz-Carlton, Pune, in Yerawada. It is among the first in the city to offer modern Japanese dining with sushi-grade fish.',
      'The menu is curated by the hotel’s culinary lead, Chef Mayyur Tiwari, and is refreshed in editions such as “Taste of Ukiyo”.',
      'It has been named in lists of India’s best restaurants and is open for dinner every day.'
    ],
    people: [{ role: 'Culinary lead', name: 'Chef Mayyur Tiwari', note: 'The Ritz-Carlton, Pune' }],
    facts: [{ label: 'Where', value: 'The Ritz-Carlton, Pune' }, { label: 'Known for', value: 'Sushi, sashimi, omakase' }, { label: 'Open', value: 'Dinner, every day' }]
  },
  'independence-brewing-company': {
    about: 'India’s first craft pub brewery, now in Baner. House beers, pizzas and comfort food.',
    story: [
      'Independence Brewing Company was founded by Avanish Vellanki and Shailly Bist, with Stone Brewing co-founder Greg Koch as a partner and adviser. They set out to move drinkers beyond mass-market lagers.',
      'Its first venue was in Pune. It brews with local grains, including Pune’s Indrayani rice.',
      'Today the Baner brewpub pairs its beers with pizzas, burgers and wings.'
    ],
    people: [{ role: 'Founders', name: 'Avanish Vellanki and Shailly Bist', note: 'With Greg Koch of Stone Brewing as adviser' }],
    facts: [{ label: 'Started', value: '2014, Pune' }, { label: 'Known for', value: 'Craft beer, Indrayani rice brew' }, { label: 'Style', value: 'Craft pub brewery' }]
  }
};

/** Stories written by restaurants in their own app (from the server). They win over the built-in ones above. */
export const SERVER_STORIES: Record<string, RestaurantStory> = {};
export const getStory = (slug: string): RestaurantStory | undefined => SERVER_STORIES[slug] || RESTAURANT_STORIES[slug];
