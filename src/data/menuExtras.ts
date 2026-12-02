import { MenuCategory, MenuItem } from '../types';

/**
 * Extra dishes so every launch restaurant has a proper menu (15 or more items).
 * Names and prices are typical for each kind of place; the restaurant replaces them with its own menu at sign-up.
 * Photos come from the app's existing food photo set, matched to the type of dish.
 */
const U = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&auto=format&fit=crop`;
const IMG: Record<string, string> = {
  dosa: U('1589301760014-d929f3979dbc'), idli: U('1668236543090-82eba5ee5976'), chaat: U('1601050690597-df0568f70950'),
  dal: U('1546833999-b9f581a1996d'), coffee: U('1514432324607-a09d9b4aefdd'), chai: U('1576092768241-dec231879fc3'),
  bun: U('1509440159596-0249088772ff'), toast: U('1525351484163-7529414344d8'), kheema: U('1545247181-516773cae754'),
  custard: U('1587314168485-3236d6710814'), biscuit: U('1499636136210-6f4ee915583e'), cake: U('1578985545062-69928b1d9587'),
  cookie: U('1558961363-fa8fdf82db35'), sandwich: U('1528735602780-2552fd46c7af'), pasta: U('1546549032-9571cd6b27df'),
  juice: U('1560806887-1e4cd0b6cbd6'), fish: U('1519708227418-c8fd9a32b7a2'), chicken: U('1626082927389-6cd097cdc6ec'),
  kebab: U('1555939594-58d7cb561ad1'), biryani: U('1563379091339-03b21ab4a4f8'), mastani: U('1572490122747-3968b75cc699'),
  misal: U('1626777552726-4a6b54c97e46'), roast: U('1532550907401-a500c9a57435'), soup: U('1547592166-23ac45744acd'),
  dimsum: U('1496116218417-1a781b1c416c'), curry: U('1540420773420-3366772f4999'), padthai: U('1559314809-0d155014e29e'),
  greencurry: U('1455619452474-d2be8b1e70cd'), beer: U('1535958636474-b021ee887b13'), wings: U('1527477321055-436158a2b00d'),
  pizza: U('1513104890138-7c749659a591'), pizza2: U('1604382355076-af4b0eb60143'), nachos: U('1513456852971-30c0b8199d4d'),
  tikka: U('1567188040759-fb8a883dc6d8'), tikka2: U('1599488615731-7e5c2823ff28'), rings: U('1639024471285-05c78b403487'),
  fries: U('1573080496219-bb080dd4f877'), fishchips: U('1579208575657-c595a05383b7'), burger: U('1568901346375-23c9450c58cd'),
  burger2: U('1550547660-d9450f859349'), ramen: U('1569718212165-3a8278d5f624'), sashimi: U('1579871494447-9811cf80d66c'),
  coldcoffee: U('1517248135467-4c7edcad34c4'), croissant: U('1555507036-ab1f4038808a'), naan: U('1565557623262-b51c2513a641'),
  tagliatelle: U('1551183053-bf91a1d81141'), tiramisu: U('1571877227200-a0d98ea607e9')
};

const ALLERGEN: Record<string, string> = { g: 'Gluten', d: 'Dairy', n: 'Nuts', e: 'Egg', s: 'Soy', f: 'Fish', h: 'Shellfish', m: 'Mustard', t: 'Sesame' };
const FLAG: Record<string, string> = { v: 'veg', n: 'non-veg', e: 'egg', vg: 'vegan' };

/** [category, name, price, description, ingredients, kind(v|n|e|vg), allergens(codes), spice 0-5, imageKey] */
type Row = [string, string, number, string, string, string, string, number, string];

const EXTRA: Record<string, Row[]> = {
  'kayani-bakery': [
    ['Biscuits & Cookies', 'Khari Biscuits (250g)', 120, 'Flaky puff-pastry biscuits, baked crisp and buttery.', 'Flour,Butter,Salt,Yeast', 'v', 'gd', 0, 'biscuit'],
    ['Biscuits & Cookies', 'Nankhatai (250g)', 140, 'Crumbly cardamom shortbread cookies.', 'Flour,Ghee,Sugar,Cardamom', 'v', 'gdn', 0, 'cookie'],
    ['Biscuits & Cookies', 'Ginger Biscuits (250g)', 130, 'Crisp spiced ginger biscuits for chai.', 'Flour,Ginger,Sugar,Butter', 'v', 'gd', 1, 'cookie'],
    ['Biscuits & Cookies', 'Coconut Macaroons (6 pcs)', 150, 'Chewy coconut macaroons, lightly toasted.', 'Coconut,Sugar,Egg white', 'e', 'e', 0, 'cookie'],
    ['Biscuits & Cookies', 'Almond Cookies (250g)', 220, 'Buttery cookies studded with roasted almonds.', 'Flour,Almonds,Butter,Sugar', 'v', 'gdn', 0, 'cookie'],
    ['Cakes & Sweets', 'Plum Cake Slice', 90, 'Dense fruit cake with rum-soaked dried fruit.', 'Dried fruit,Flour,Butter,Spices', 'e', 'gden', 0, 'cake'],
    ['Cakes & Sweets', 'Dundee Cake Slice', 90, 'Classic almond-topped fruit cake.', 'Flour,Almonds,Dried fruit,Butter', 'e', 'gden', 0, 'cake'],
    ['Cakes & Sweets', 'Chocolate Pastry', 110, 'Soft chocolate sponge with ganache.', 'Flour,Cocoa,Cream,Sugar', 'e', 'gde', 0, 'cake'],
    ['Cakes & Sweets', 'Lagan Nu Custard', 120, 'Baked Parsi wedding custard with nutmeg and cardamom.', 'Milk,Eggs,Sugar,Nutmeg', 'e', 'de', 0, 'custard'],
    ['Savoury Bakes', 'Mutton Keema Samosa (2 pcs)', 90, 'Crisp pastry parcels of spiced mutton mince.', 'Mutton mince,Flour,Spices', 'n', 'g', 2, 'kheema'],
    ['Savoury Bakes', 'Chicken Patties (2 pcs)', 100, 'Flaky puff pastry with a spiced chicken filling.', 'Chicken,Flour,Butter,Onion', 'n', 'gd', 1, 'sandwich'],
    ['Savoury Bakes', 'Cheese Puff', 60, 'Golden puff pastry with melted cheese.', 'Flour,Cheese,Butter', 'v', 'gd', 0, 'toast'],
    ['Savoury Bakes', 'Veg Puff', 50, 'Flaky pastry filled with seasoned vegetables.', 'Flour,Potato,Peas,Spices', 'v', 'gd', 1, 'toast']
  ],
  'le-plaisir': [
    ['Starters', 'Sourdough Cheese Bread', 280, 'Warm sourdough baked with three cheeses and garlic butter.', 'Sourdough,Cheese,Garlic,Butter', 'v', 'gd', 0, 'toast'],
    ['Starters', 'Paprika Potato Wedges', 240, 'Crisp wedges tossed in smoked paprika, with aioli.', 'Potato,Paprika,Aioli', 'v', 'e', 1, 'fries'],
    ['Starters', 'French Onion Soup', 290, 'Slow-cooked onion broth topped with a gruyère crouton.', 'Onion,Beef stock,Gruyère,Bread', 'n', 'gd', 0, 'soup'],
    ['Starters', 'Mushroom Bruschetta', 320, 'Garlic mushrooms on toasted baguette with herbs.', 'Mushroom,Baguette,Garlic,Thyme', 'v', 'g', 0, 'toast'],
    ['Pasta & Mains', 'Three Cheese White Pasta', 440, 'Penne in a creamy blend of three cheeses.', 'Penne,Cream,Parmesan,Mozzarella', 'v', 'gd', 0, 'pasta'],
    ['Pasta & Mains', 'Tagliatelle Alfredo with Chicken', 480, 'Ribbon pasta in garlic cream with grilled chicken.', 'Tagliatelle,Chicken,Cream,Parmesan', 'n', 'gd', 0, 'tagliatelle'],
    ['Pasta & Mains', 'Herb Roasted Chicken with Mash', 520, 'Roast chicken breast, buttery mash and pan jus.', 'Chicken,Potato,Butter,Thyme', 'n', 'd', 0, 'roast'],
    ['Pasta & Mains', 'Margherita Pizza', 420, 'Thin-crust pizza with tomato, basil and mozzarella.', 'Dough,Tomato,Mozzarella,Basil', 'v', 'gd', 0, 'pizza2'],
    ['Pasta & Mains', 'Pan-Seared Fish with Lemon Butter', 560, 'Fillet of fish with lemon butter and sautéed vegetables.', 'Fish,Butter,Lemon,Vegetables', 'n', 'fd', 0, 'fish'],
    ['Desserts & Coffee', 'Tiramisu', 340, 'Espresso-soaked sponge and mascarpone cream.', 'Mascarpone,Espresso,Ladyfingers,Cocoa', 'e', 'gde', 0, 'tiramisu'],
    ['Desserts & Coffee', 'Almond Croissant', 190, 'Buttery croissant filled with almond cream.', 'Flour,Butter,Almond', 'v', 'gdn', 0, 'croissant'],
    ['Desserts & Coffee', 'Flat White', 190, 'Double espresso with velvety steamed milk.', 'Espresso,Milk', 'v', 'd', 0, 'coffee'],
    ['Desserts & Coffee', 'Iced Cold Coffee', 210, 'Chilled coffee blended with ice cream.', 'Coffee,Milk,Ice cream', 'v', 'd', 0, 'coldcoffee']
  ],
  'toit-pune': [
    ['Beer', 'Toit Basmati Blonde Pint', 340, 'Light, crisp blonde brewed with basmati rice.', 'Barley malt,Basmati rice,Hops', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Toit Weiss Pint', 340, 'Cloudy wheat beer with banana and clove notes.', 'Wheat malt,Hops,Yeast', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Toit Tintin Toit Pint', 360, 'A Belgian-style witbier, bright with orange and coriander.', 'Wheat,Orange peel,Coriander', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Toit Dark Knight Pint', 360, 'A dark porter with coffee and chocolate notes.', 'Roasted malt,Hops', 'vg', 'g', 0, 'beer'],
    ['Pizza', 'Margherita Woodfired Pizza', 520, 'Tomato, mozzarella and basil from the wood oven.', 'Dough,Tomato,Mozzarella,Basil', 'v', 'gd', 0, 'pizza2'],
    ['Pizza', 'Chicken Tikka Pizza', 620, 'Smoky chicken tikka, onion and green chilli.', 'Dough,Chicken tikka,Onion,Cheese', 'n', 'gd', 2, 'pizza'],
    ['Pizza', 'Pepperoni Pizza', 640, 'Classic pepperoni with mozzarella.', 'Dough,Pepperoni,Mozzarella', 'n', 'gd', 1, 'pizza'],
    ['Bar Bites', 'Loaded Nachos', 420, 'Corn chips with cheese, salsa, beans and jalapeño.', 'Corn chips,Cheese,Salsa,Beans', 'v', 'd', 2, 'nachos'],
    ['Bar Bites', 'Peri Peri Fries', 280, 'Crisp fries dusted in peri-peri spice.', 'Potato,Peri peri', 'vg', '', 2, 'fries'],
    ['Bar Bites', 'Onion Rings', 280, 'Beer-battered onion rings with a smoky dip.', 'Onion,Beer batter', 'v', 'g', 1, 'rings'],
    ['Bar Bites', 'Chicken Wings Tossed in BBQ', 460, 'Crisp wings glazed in smoky barbecue sauce.', 'Chicken wings,BBQ sauce', 'n', 's', 1, 'wings'],
    ['Mains', 'Beer Battered Fish & Chips', 560, 'Crisp battered fish with chunky chips and tartare.', 'Fish,Beer batter,Potato', 'n', 'gfe', 0, 'fishchips'],
    ['Mains', 'Toit Chicken Burger', 480, 'Crispy chicken burger with house sauce and slaw.', 'Chicken,Bun,Slaw', 'n', 'ge', 1, 'burger']
  ],
  'vaishali-restaurant': [
    ['Dosa & Uttapam', 'Plain Dosa', 120, 'Crisp rice-and-lentil crepe with chutney and sambar.', 'Rice,Urad dal', 'vg', '', 0, 'dosa'],
    ['Dosa & Uttapam', 'Paper Masala Dosa', 160, 'Extra-thin crisp dosa with potato masala.', 'Rice,Urad dal,Potato', 'vg', '', 1, 'dosa'],
    ['Dosa & Uttapam', 'Onion Uttapam', 150, 'Thick pancake topped with onion and chilli.', 'Rice,Urad dal,Onion', 'vg', '', 1, 'idli'],
    ['Dosa & Uttapam', 'Rava Masala Dosa', 160, 'Crisp semolina dosa with potato masala.', 'Semolina,Potato,Onion', 'vg', 'g', 1, 'dosa'],
    ['Idli, Vada & Snacks', 'Idli Sambar (2 pcs)', 90, 'Steamed rice cakes with sambar and coconut chutney.', 'Rice,Urad dal,Lentils', 'vg', '', 0, 'idli'],
    ['Idli, Vada & Snacks', 'Medu Vada (2 pcs)', 100, 'Crisp lentil doughnuts with sambar.', 'Urad dal,Pepper', 'vg', '', 1, 'idli'],
    ['Idli, Vada & Snacks', 'Misal Pav', 140, 'Spicy sprout curry with farsan and pav.', 'Sprouts,Farsan,Pav', 'v', 'g', 3, 'misal'],
    ['Idli, Vada & Snacks', 'Sabudana Khichdi', 130, 'Tapioca pearls with peanuts and potato.', 'Sabudana,Peanuts,Potato', 'vg', 'n', 1, 'chaat'],
    ['Chaat & Sandwiches', 'Pani Puri', 90, 'Crisp puris with spiced mint water.', 'Puri,Chickpeas,Mint water', 'vg', 'g', 2, 'chaat'],
    ['Chaat & Sandwiches', 'Bhel Puri', 90, 'Puffed rice with chutneys, onion and sev.', 'Puffed rice,Sev,Chutney', 'vg', 'g', 2, 'chaat'],
    ['Chaat & Sandwiches', 'Grilled Cheese Sandwich', 140, 'Toasted sandwich with melted cheese and chutney.', 'Bread,Cheese,Chutney', 'v', 'gd', 1, 'sandwich'],
    ['Beverages', 'Masala Chai', 40, 'Spiced milk tea.', 'Tea,Milk,Ginger', 'v', 'd', 0, 'chai'],
    ['Beverages', 'Fresh Lime Soda', 70, 'Sweet-salted fresh lime soda.', 'Lime,Soda', 'vg', '', 0, 'juice']
  ],
  'blue-tokai-coffee-roasters-koregaon-park': [
    ['Hot Coffee', 'Espresso', 140, 'A short, intense shot of freshly roasted coffee.', 'Coffee', 'vg', '', 0, 'coffee'],
    ['Hot Coffee', 'Americano', 160, 'Espresso lengthened with hot water.', 'Coffee,Water', 'vg', '', 0, 'coffee'],
    ['Hot Coffee', 'Cappuccino', 190, 'Espresso with equal parts steamed milk and foam.', 'Coffee,Milk', 'v', 'd', 0, 'coffee'],
    ['Hot Coffee', 'Cortado', 180, 'Espresso cut with a little warm milk.', 'Coffee,Milk', 'v', 'd', 0, 'coffee'],
    ['Hot Coffee', 'Pour Over', 220, 'Single-estate coffee brewed slowly by hand.', 'Coffee', 'vg', '', 0, 'coffee'],
    ['Cold Coffee', 'Cold Brew', 210, 'Coffee steeped cold for 18 hours.', 'Coffee,Water', 'vg', '', 0, 'coldcoffee'],
    ['Cold Coffee', 'Iced Latte', 220, 'Espresso over cold milk and ice.', 'Coffee,Milk,Ice', 'v', 'd', 0, 'coldcoffee'],
    ['Cold Coffee', 'Vietnamese Style Iced Coffee', 230, 'Strong coffee with sweet condensed milk over ice.', 'Coffee,Condensed milk', 'v', 'd', 0, 'coldcoffee'],
    ['Bakes', 'Butter Croissant', 170, 'Flaky all-butter croissant.', 'Flour,Butter', 'v', 'gd', 0, 'croissant'],
    ['Bakes', 'Chocolate Brownie', 170, 'Fudgy dark chocolate brownie.', 'Chocolate,Flour,Butter,Egg', 'e', 'gde', 0, 'cake'],
    ['Bakes', 'Banana Walnut Cake', 160, 'Moist banana loaf with toasted walnuts.', 'Banana,Walnut,Flour', 'e', 'gden', 0, 'cake'],
    ['Light Bites', 'Avocado Toast', 340, 'Smashed avocado on sourdough with chilli flakes.', 'Avocado,Sourdough,Lemon', 'vg', 'g', 1, 'toast'],
    ['Light Bites', 'Grilled Cheese Toastie', 280, 'Sourdough toastie with melted cheddar.', 'Sourdough,Cheddar', 'v', 'gd', 0, 'sandwich']
  ],
  'paasha-jw-marriott': [
    ['Starters', 'Murgh Malai Tikka', 720, 'Creamy, mildly spiced chicken tikka from the tandoor.', 'Chicken,Cream,Cashew,Cardamom', 'n', 'dn', 1, 'tikka2'],
    ['Starters', 'Hariyali Paneer Tikka', 640, 'Paneer marinated in mint and coriander, charred in the tandoor.', 'Paneer,Mint,Coriander', 'v', 'd', 1, 'tikka'],
    ['Starters', 'Galouti Kebab', 780, 'Melt-in-the-mouth minced lamb kebab on ulte tawa paratha.', 'Lamb,Spices,Paratha', 'n', 'g', 2, 'kebab'],
    ['Starters', 'Tandoori Prawns', 920, 'Jumbo prawns in ajwain and yoghurt marinade.', 'Prawns,Yoghurt,Ajwain', 'n', 'hd', 2, 'tikka2'],
    ['Mains', 'Butter Chicken', 820, 'Tandoori chicken in a velvety tomato-butter gravy.', 'Chicken,Tomato,Butter,Cream', 'n', 'd', 1, 'curry'],
    ['Mains', 'Paneer Lababdar', 700, 'Paneer in a rich onion-tomato gravy.', 'Paneer,Tomato,Onion,Cream', 'v', 'd', 1, 'curry'],
    ['Mains', 'Lamb Rogan Josh', 940, 'Slow-cooked lamb in Kashmiri chilli gravy.', 'Lamb,Kashmiri chilli,Yoghurt', 'n', 'd', 3, 'curry'],
    ['Mains', 'Dal Paasha', 620, 'The house black dal, slow-simmered overnight.', 'Black lentils,Butter,Cream', 'v', 'd', 1, 'dal'],
    ['Biryani & Breads', 'Hyderabadi Chicken Dum Biryani', 860, 'Layered basmati and chicken sealed and cooked on dum.', 'Basmati,Chicken,Saffron,Mint', 'n', 'd', 2, 'biryani'],
    ['Biryani & Breads', 'Garlic Naan', 160, 'Tandoor naan brushed with garlic butter.', 'Flour,Garlic,Butter', 'v', 'gd', 0, 'naan'],
    ['Biryani & Breads', 'Laccha Paratha', 150, 'Layered whole-wheat paratha.', 'Wheat flour,Ghee', 'v', 'gd', 0, 'naan'],
    ['Desserts', 'Gulab Jamun with Rabri', 420, 'Warm milk dumplings with thickened sweet milk.', 'Khoya,Sugar,Milk', 'v', 'gd', 0, 'cake'],
    ['Desserts', 'Kulfi Falooda', 440, 'Pistachio kulfi with falooda and rose syrup.', 'Milk,Pistachio,Rose', 'v', 'dn', 0, 'mastani']
  ],
  'chitale-bandhu-mithaiwale': [
    ['Namkeen', 'Bakarwadi (250g)', 130, 'The famous spiced, crunchy Pune snack.', 'Gram flour,Coconut,Sesame,Spices', 'vg', 't', 2, 'biscuit'],
    ['Namkeen', 'Chivda (250g)', 110, 'Flattened rice mix with peanuts and curry leaf.', 'Poha,Peanuts,Curry leaf', 'vg', 'n', 1, 'chaat'],
    ['Namkeen', 'Shankarpali (250g)', 120, 'Crisp sweet diamonds, tea-time favourite.', 'Flour,Sugar,Ghee', 'v', 'gd', 0, 'cookie'],
    ['Mithai', 'Kaju Katli (250g)', 380, 'Silky cashew fudge with silver varq.', 'Cashew,Sugar', 'vg', 'n', 0, 'cake'],
    ['Mithai', 'Mango Burfi (250g)', 320, 'Alphonso mango fudge.', 'Mango,Milk,Sugar', 'v', 'd', 0, 'cake'],
    ['Mithai', 'Motichoor Ladoo (250g)', 220, 'Fine boondi ladoos with cardamom.', 'Gram flour,Ghee,Sugar', 'v', 'd', 0, 'cake'],
    ['Mithai', 'Peda (250g)', 260, 'Soft milk peda.', 'Khoya,Sugar,Cardamom', 'v', 'd', 0, 'cake'],
    ['Mithai', 'Kesar Shrikhand (250g)', 150, 'Thick strained yoghurt with saffron and nuts.', 'Yoghurt,Saffron,Sugar', 'v', 'dn', 0, 'mastani'],
    ['Mithai', 'Amrakhand (250g)', 160, 'Shrikhand blended with mango pulp.', 'Yoghurt,Mango,Sugar', 'v', 'd', 0, 'mastani'],
    ['Snacks & Meals', 'Batata Vada (2 pcs)', 80, 'Spiced potato fritters with chutney.', 'Potato,Gram flour,Chilli', 'vg', '', 2, 'chaat'],
    ['Snacks & Meals', 'Sabudana Vada (2 pcs)', 90, 'Crisp tapioca and peanut fritters.', 'Sabudana,Peanuts,Potato', 'vg', 'n', 1, 'chaat'],
    ['Snacks & Meals', 'Misal Pav', 140, 'Spicy sprout curry, farsan and pav.', 'Sprouts,Farsan,Pav', 'v', 'g', 3, 'misal'],
    ['Drinks', 'Sweet Lassi', 90, 'Thick chilled sweet lassi.', 'Yoghurt,Sugar', 'v', 'd', 0, 'juice'],
    ['Drinks', 'Masala Chai', 40, 'Spiced milk tea.', 'Tea,Milk,Ginger', 'v', 'd', 0, 'chai']
  ],
  'hotel-dehaati': [
    ['Thali', 'Veg Kolhapuri Thali', 420, 'A full thali with pithla, bhakri, vegetables, rice and sweet.', 'Vegetables,Bhakri,Rice,Pithla', 'v', 'g', 3, 'dal'],
    ['Thali', 'Chicken Kolhapuri Thali', 520, 'Chicken sukka, tambda rassa, bhakri and rice.', 'Chicken,Kolhapuri masala,Bhakri', 'n', 'g', 4, 'curry'],
    ['Thali', 'Mutton Kolhapuri Thali', 640, 'Mutton sukka and rassa, bhakri, rice and sweet.', 'Mutton,Kolhapuri masala,Bhakri', 'n', 'g', 4, 'curry'],
    ['Non-Veg Specials', 'Tambda Rassa (Red Curry)', 380, 'Fiery red mutton curry, a Kolhapur signature.', 'Mutton,Red chilli,Coconut', 'n', '', 5, 'curry'],
    ['Non-Veg Specials', 'Pandhra Rassa (White Curry)', 380, 'Mild white curry of coconut and poppy seed.', 'Mutton,Coconut,Poppy seed', 'n', '', 1, 'curry'],
    ['Non-Veg Specials', 'Chicken Sukka', 420, 'Dry-roasted chicken in Kolhapuri spices.', 'Chicken,Dry coconut,Spices', 'n', '', 4, 'chicken'],
    ['Non-Veg Specials', 'Egg Bhurji with Bhakri', 220, 'Spiced scrambled eggs with jowar bhakri.', 'Egg,Onion,Chilli', 'e', 'e', 2, 'toast'],
    ['Vegetarian', 'Zunka Bhakri', 240, 'Gram-flour dry curry with jowar bhakri.', 'Gram flour,Onion,Chilli', 'vg', '', 2, 'dal'],
    ['Vegetarian', 'Pithla Bhakri', 240, 'Rustic gram-flour pithla with bhakri.', 'Gram flour,Garlic,Bhakri', 'vg', '', 2, 'dal'],
    ['Vegetarian', 'Misal Pav', 160, 'Kolhapuri sprout misal with kat and pav.', 'Sprouts,Farsan,Pav', 'v', 'g', 4, 'misal'],
    ['Sides & Sweets', 'Solkadhi', 90, 'Cooling kokum and coconut drink.', 'Kokum,Coconut', 'vg', '', 0, 'juice'],
    ['Sides & Sweets', 'Puran Poli', 120, 'Sweet lentil flatbread with ghee.', 'Chana dal,Jaggery,Wheat,Ghee', 'v', 'gd', 0, 'toast'],
    ['Sides & Sweets', 'Shrikhand', 110, 'Sweet strained yoghurt with cardamom.', 'Yoghurt,Sugar,Cardamom', 'v', 'd', 0, 'mastani']
  ],
  'effingut-brewerkz': [
    ['Beer', 'Effingut Wheat Beer Pint', 320, 'Soft wheat beer with a citrus finish.', 'Wheat,Hops', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Effingut IPA Pint', 360, 'Hop-forward IPA with grapefruit bitterness.', 'Barley,Hops', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Mango Chilli Cider Pint', 340, 'Sweet mango cider with a gentle chilli kick.', 'Apple,Mango,Chilli', 'vg', '', 1, 'beer'],
    ['Beer', 'Effingut Stout Pint', 360, 'Roasty stout with chocolate and coffee.', 'Roasted malt,Hops', 'vg', 'g', 0, 'beer'],
    ['Bar Bites', 'Loaded Nachos', 420, 'Corn chips with cheese, beans, jalapeño and salsa.', 'Corn chips,Cheese,Salsa', 'v', 'd', 2, 'nachos'],
    ['Bar Bites', 'Chicken Wings', 440, 'Crisp wings in your choice of sauce.', 'Chicken wings,Sauce', 'n', 's', 2, 'wings'],
    ['Bar Bites', 'Peri Peri Fries', 260, 'Crisp fries with peri-peri seasoning.', 'Potato,Peri peri', 'vg', '', 2, 'fries'],
    ['BBQ & Mains', 'BBQ Chicken Burger', 480, 'Grilled chicken burger with smoky BBQ sauce.', 'Chicken,Bun,BBQ sauce', 'n', 'ge', 1, 'burger'],
    ['BBQ & Mains', 'Pulled Pork Burger', 540, 'Slow-cooked pulled pork with slaw.', 'Pork,Bun,Slaw', 'n', 'ge', 1, 'burger2'],
    ['BBQ & Mains', 'Smoked BBQ Ribs', 780, 'Fall-off-the-bone ribs in house BBQ glaze.', 'Pork ribs,BBQ glaze', 'n', 's', 1, 'chicken'],
    ['BBQ & Mains', 'Beer Battered Fish & Chips', 560, 'Crisp battered fish with chips and tartare.', 'Fish,Beer batter,Potato', 'n', 'gfe', 0, 'fishchips'],
    ['BBQ & Mains', 'Wood Fired Margherita Pizza', 480, 'Tomato, mozzarella and basil.', 'Dough,Tomato,Mozzarella', 'v', 'gd', 0, 'pizza2'],
    ['BBQ & Mains', 'Paneer Tikka Skewers', 420, 'Charred paneer with peppers and onion.', 'Paneer,Peppers,Spices', 'v', 'd', 2, 'tikka']
  ],
  'elephant-co-baner': [
    ['Small Plates', 'Edamame with Sea Salt', 260, 'Steamed soybeans tossed in sea salt.', 'Edamame,Salt', 'vg', 's', 0, 'dimsum'],
    ['Small Plates', 'Vegetable Dim Sum (6 pcs)', 340, 'Steamed dumplings of vegetables and water chestnut.', 'Vegetables,Wrapper', 'vg', 'gs', 0, 'dimsum'],
    ['Small Plates', 'Chicken Gyoza (6 pcs)', 380, 'Pan-fried chicken dumplings with ponzu.', 'Chicken,Cabbage,Wrapper', 'n', 'gs', 1, 'dimsum'],
    ['Small Plates', 'Crispy Lotus Stem', 360, 'Crisp lotus stem tossed in honey chilli.', 'Lotus stem,Honey,Chilli', 'v', '', 2, 'rings'],
    ['Mains', 'Grilled Chicken Asian Style', 520, 'Grilled chicken with a ginger-soy glaze.', 'Chicken,Ginger,Soy', 'n', 's', 1, 'chicken'],
    ['Mains', 'Thai Green Curry with Rice', 480, 'Coconut green curry with jasmine rice.', 'Coconut,Green curry paste,Vegetables', 'v', '', 3, 'greencurry'],
    ['Mains', 'Pad Thai', 460, 'Rice noodles in tamarind sauce with peanuts.', 'Rice noodles,Tamarind,Peanuts', 'v', 'nsf', 2, 'padthai'],
    ['Mains', 'Teriyaki Salmon', 780, 'Pan-seared salmon in teriyaki glaze.', 'Salmon,Teriyaki', 'n', 'fs', 0, 'fish'],
    ['Mains', 'Chicken Katsu Curry', 560, 'Crumbed chicken cutlet with Japanese curry.', 'Chicken,Panko,Curry roux', 'n', 'gs', 1, 'curry'],
    ['Noodles & Rice', 'Tonkotsu Ramen', 620, 'Rich pork broth with noodles, egg and chashu.', 'Pork,Noodles,Egg', 'n', 'ges', 1, 'ramen'],
    ['Noodles & Rice', 'Burnt Garlic Fried Rice', 380, 'Wok-fried rice with crisp garlic.', 'Rice,Garlic,Soy', 'vg', 's', 1, 'biryani'],
    ['Drinks & Dessert', 'Craft Beer (Pint)', 340, 'Rotating craft beer on tap.', 'Barley,Hops', 'vg', 'g', 0, 'beer'],
    ['Drinks & Dessert', 'Matcha Cheesecake', 360, 'Creamy cheesecake with matcha.', 'Cream cheese,Matcha,Biscuit', 'e', 'gde', 0, 'cake']
  ],
  'dohiti-art-cafe-patisserie': [
    ['Breads', 'Sourdough Loaf', 240, 'Naturally leavened sourdough, baked each morning.', 'Flour,Water,Salt,Starter', 'vg', 'g', 0, 'toast'],
    ['Breads', 'Multigrain Loaf', 220, 'Seeded multigrain bread.', 'Wheat,Seeds', 'vg', 'gt', 0, 'toast'],
    ['Breads', 'Focaccia with Rosemary', 180, 'Olive-oil focaccia with rosemary and sea salt.', 'Flour,Olive oil,Rosemary', 'vg', 'g', 0, 'toast'],
    ['Viennoiserie', 'Butter Croissant', 150, 'Laminated all-butter croissant.', 'Flour,Butter', 'v', 'gd', 0, 'croissant'],
    ['Viennoiserie', 'Pain au Chocolat', 170, 'Croissant dough with dark chocolate.', 'Flour,Butter,Chocolate', 'v', 'gd', 0, 'croissant'],
    ['Viennoiserie', 'Almond Croissant', 190, 'Filled and topped with almond cream.', 'Flour,Butter,Almond', 'v', 'gdn', 0, 'croissant'],
    ['Pastries & Cakes', 'Chocolate Éclair', 190, 'Choux with chocolate cream and glaze.', 'Flour,Cream,Chocolate,Egg', 'e', 'gde', 0, 'cake'],
    ['Pastries & Cakes', 'Lemon Tart', 220, 'Crisp shell with tangy lemon curd.', 'Lemon,Butter,Egg', 'e', 'gde', 0, 'cake'],
    ['Pastries & Cakes', 'Tiramisu Cup', 260, 'Mascarpone cream with coffee-soaked sponge.', 'Mascarpone,Espresso', 'e', 'gde', 0, 'tiramisu'],
    ['Pastries & Cakes', 'Chocolate Brownie', 160, 'Fudgy brownie with walnuts.', 'Chocolate,Walnut,Flour', 'e', 'gden', 0, 'cookie'],
    ['Savoury & Cafe', 'Cheese & Herb Quiche', 260, 'Buttery tart with cheese, herbs and egg.', 'Cheese,Egg,Herbs', 'e', 'gde', 0, 'toast'],
    ['Savoury & Cafe', 'Flat White', 180, 'Espresso with steamed milk.', 'Espresso,Milk', 'v', 'd', 0, 'coffee'],
    ['Savoury & Cafe', 'Iced Latte', 200, 'Espresso over cold milk.', 'Espresso,Milk', 'v', 'd', 0, 'coldcoffee']
  ],
  'cafe-paashh': [
    ['Breakfast', 'Avocado Toast on Multigrain', 380, 'Avocado, seeds and lemon on multigrain.', 'Avocado,Multigrain,Seeds', 'vg', 'g', 0, 'toast'],
    ['Breakfast', 'Veg Omelette-style Besan Chilla', 280, 'Gram-flour pancake with vegetables.', 'Gram flour,Vegetables', 'vg', '', 1, 'toast'],
    ['Breakfast', 'Granola Bowl with Fruit', 320, 'House granola, yoghurt and seasonal fruit.', 'Oats,Yoghurt,Fruit', 'v', 'dn', 0, 'cake'],
    ['Mains', 'Quinoa Veg Bowl', 420, 'Quinoa with roasted vegetables and tahini.', 'Quinoa,Vegetables,Tahini', 'vg', 't', 0, 'pasta'],
    ['Mains', 'Pesto Penne with Seasonal Veg', 440, 'Penne in basil pesto with grilled vegetables.', 'Penne,Basil,Pine nuts', 'v', 'gdn', 0, 'pasta'],
    ['Mains', 'Wood Fired Veg Pizza', 460, 'Thin pizza with roasted seasonal vegetables.', 'Dough,Tomato,Cheese,Vegetables', 'v', 'gd', 0, 'pizza2'],
    ['Mains', 'Millet Khichdi Bowl', 360, 'Comforting millet and lentil khichdi with ghee.', 'Millet,Lentils,Ghee', 'v', 'd', 1, 'dal'],
    ['Mains', 'Paneer Steak with Greens', 480, 'Grilled paneer steak with herb butter.', 'Paneer,Butter,Greens', 'v', 'd', 1, 'tikka'],
    ['Soups & Salads', 'Roasted Tomato Soup', 240, 'Slow-roasted tomato soup with basil.', 'Tomato,Basil,Garlic', 'vg', '', 0, 'soup'],
    ['Soups & Salads', 'Beetroot & Feta Salad', 360, 'Roasted beetroot, feta and walnuts.', 'Beetroot,Feta,Walnut', 'v', 'dn', 0, 'pasta'],
    ['Drinks & Sweets', 'Cold-Pressed Juice', 220, 'Fresh seasonal fruit juice, pressed to order.', 'Seasonal fruit', 'vg', '', 0, 'juice'],
    ['Drinks & Sweets', 'Organic Filter Coffee', 180, 'Slow-brewed filter coffee.', 'Coffee', 'vg', '', 0, 'coffee'],
    ['Drinks & Sweets', 'Jaggery Banana Cake', 220, 'Moist cake sweetened with jaggery.', 'Banana,Jaggery,Flour', 'v', 'gd', 0, 'cake']
  ],
  'malaka-spice': [
    ['Starters', 'Vegetable Spring Rolls', 340, 'Crisp rolls with sweet chilli dip.', 'Cabbage,Carrot,Wrapper', 'vg', 'g', 1, 'dimsum'],
    ['Starters', 'Chicken Satay', 420, 'Grilled skewers with peanut sauce.', 'Chicken,Peanut,Coconut', 'n', 'n', 1, 'kebab'],
    ['Starters', 'Tom Yum Soup', 360, 'Hot and sour Thai soup with lemongrass.', 'Lemongrass,Galangal,Lime', 'n', 'h', 3, 'soup'],
    ['Starters', 'Tom Kha Soup', 360, 'Coconut galangal soup.', 'Coconut,Galangal,Mushroom', 'v', '', 2, 'soup'],
    ['Mains', 'Pad Thai', 460, 'Rice noodles in tamarind sauce with peanuts.', 'Rice noodles,Tamarind,Peanuts', 'v', 'ns', 2, 'padthai'],
    ['Mains', 'Red Thai Curry with Rice', 480, 'Coconut red curry with jasmine rice.', 'Coconut,Red curry paste', 'v', '', 3, 'curry'],
    ['Mains', 'Nasi Goreng', 460, 'Indonesian fried rice with a fried egg.', 'Rice,Egg,Kecap manis', 'e', 'es', 2, 'biryani'],
    ['Mains', 'Hainanese Chicken Rice', 480, 'Poached chicken with fragrant rice and ginger sauce.', 'Chicken,Rice,Ginger', 'n', 's', 0, 'chicken'],
    ['Mains', 'Singapore Laksa', 520, 'Spicy coconut noodle soup.', 'Noodles,Coconut,Prawn', 'n', 'h', 3, 'ramen'],
    ['Mains', 'Pho (Vietnamese Noodle Soup)', 500, 'Fragrant broth, rice noodles and herbs.', 'Rice noodles,Star anise,Herbs', 'n', '', 1, 'ramen'],
    ['Sides & Dessert', 'Wok Tossed Greens', 320, 'Seasonal greens with garlic.', 'Greens,Garlic', 'vg', 's', 0, 'pasta'],
    ['Sides & Dessert', 'Sticky Rice with Mango', 380, 'Sweet sticky rice, fresh mango and coconut cream.', 'Sticky rice,Mango,Coconut', 'vg', '', 0, 'mastani'],
    ['Sides & Dessert', 'Thai Iced Tea', 220, 'Sweet spiced tea with milk.', 'Tea,Milk,Spices', 'v', 'd', 0, 'chai']
  ],
  'ukiyo': [
    ['Sashimi & Sushi', 'Sake (Salmon) Nigiri (2 pcs)', 520, 'Salmon over seasoned sushi rice.', 'Salmon,Sushi rice', 'n', 'f', 0, 'sashimi'],
    ['Sashimi & Sushi', 'Tuna Nigiri (2 pcs)', 620, 'Bluefin tuna over sushi rice.', 'Tuna,Sushi rice', 'n', 'f', 0, 'sashimi'],
    ['Sashimi & Sushi', 'California Roll (8 pcs)', 640, 'Crab, avocado and cucumber roll.', 'Crab,Avocado,Rice,Nori', 'n', 'hf', 0, 'sashimi'],
    ['Sashimi & Sushi', 'Vegetable Maki (8 pcs)', 480, 'Cucumber, avocado and pickled radish roll.', 'Cucumber,Avocado,Rice', 'vg', 's', 0, 'sashimi'],
    ['Small Plates', 'Edamame', 260, 'Steamed soybeans with sea salt.', 'Edamame,Salt', 'vg', 's', 0, 'dimsum'],
    ['Small Plates', 'Gyoza (6 pcs)', 480, 'Pan-fried dumplings with ponzu.', 'Pork,Cabbage,Wrapper', 'n', 'gs', 1, 'dimsum'],
    ['Small Plates', 'Chicken Karaage', 540, 'Japanese fried chicken with yuzu mayo.', 'Chicken,Potato starch,Yuzu', 'n', 'ge', 0, 'chicken'],
    ['Small Plates', 'Agedashi Tofu', 420, 'Crisp tofu in dashi broth.', 'Tofu,Dashi', 'v', 'sf', 0, 'soup'],
    ['Mains', 'Tonkotsu Ramen', 720, 'Slow pork broth, noodles, egg and chashu.', 'Pork,Noodles,Egg', 'n', 'ges', 1, 'ramen'],
    ['Mains', 'Black Cod Miso', 1480, 'Miso-marinated black cod, roasted.', 'Black cod,Miso', 'n', 'fs', 0, 'fish'],
    ['Mains', 'Chicken Teriyaki Don', 680, 'Teriyaki chicken over rice.', 'Chicken,Teriyaki,Rice', 'n', 's', 0, 'chicken'],
    ['Desserts', 'Matcha Tiramisu', 480, 'Matcha-dusted tiramisu.', 'Mascarpone,Matcha', 'e', 'gde', 0, 'tiramisu'],
    ['Desserts', 'Mochi Ice Cream (3 pcs)', 420, 'Chewy rice cake filled with ice cream.', 'Rice,Ice cream', 'v', 'd', 0, 'mastani']
  ],
  'independence-brewing-company': [
    ['Beer', 'Indrayani Rice Lager Pint', 340, 'Light lager brewed with Pune’s Indrayani rice.', 'Barley,Indrayani rice,Hops', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Independence Hefeweizen Pint', 340, 'Wheat beer with banana and clove.', 'Wheat,Hops', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Independence IPA Pint', 360, 'Hoppy IPA with citrus.', 'Barley,Hops', 'vg', 'g', 0, 'beer'],
    ['Beer', 'Independence Stout Pint', 360, 'Dark stout with chocolate notes.', 'Roasted malt,Hops', 'vg', 'g', 0, 'beer'],
    ['Pub Food', 'Loaded Cheese Nachos', 420, 'Corn chips with cheese, salsa and jalapeño.', 'Corn chips,Cheese,Salsa', 'v', 'd', 2, 'nachos'],
    ['Pub Food', 'Crispy Chicken Wings', 440, 'Crisp wings with house sauce.', 'Chicken wings,Sauce', 'n', 's', 2, 'wings'],
    ['Pub Food', 'Beer Battered Fish & Chips', 560, 'Crisp battered fish, chunky chips.', 'Fish,Beer batter,Potato', 'n', 'gfe', 0, 'fishchips'],
    ['Pub Food', 'Classic Chicken Burger', 460, 'Grilled chicken burger with lettuce and house sauce.', 'Chicken,Bun,Lettuce', 'n', 'ge', 1, 'burger'],
    ['Pub Food', 'Margherita Pizza', 460, 'Tomato, mozzarella and basil.', 'Dough,Tomato,Mozzarella', 'v', 'gd', 0, 'pizza2'],
    ['Pub Food', 'Pepperoni Pizza', 560, 'Pepperoni and mozzarella.', 'Dough,Pepperoni,Mozzarella', 'n', 'gd', 1, 'pizza'],
    ['Pub Food', 'Peri Peri Fries', 260, 'Crisp fries with peri-peri.', 'Potato,Peri peri', 'vg', '', 2, 'fries'],
    ['Pub Food', 'Onion Rings', 280, 'Beer-battered onion rings.', 'Onion,Batter', 'v', 'g', 1, 'rings'],
    ['Pub Food', 'Paneer Tikka', 420, 'Tandoori paneer with peppers.', 'Paneer,Spices', 'v', 'd', 2, 'tikka']
  ]
};

/** Adds the extra dishes and their categories to a restaurant's generated menu. */
export function withExtraMenu(slug: string, restaurantId: string, categories: MenuCategory[], dishes: MenuItem[]): { categories: MenuCategory[]; dishes: MenuItem[] } {
  const rows = EXTRA[slug];
  if (!rows) return { categories, dishes };
  const names = new Set(dishes.map((d) => d.name.toLowerCase()));
  const catIds = new Map<string, string>();
  const outCats = [...categories];
  const outDishes = [...dishes];
  let order = outDishes.length;
  rows.forEach(([cat, name, price, desc, ing, kind, all, spice, img]) => {
    if (names.has(name.toLowerCase())) return;
    let id = catIds.get(cat);
    if (!id) {
      id = `cat-${slug}-x${catIds.size + 1}`;
      catIds.set(cat, id);
      outCats.push({ id, restaurant_id: restaurantId, name: cat, sort_order: 100 + catIds.size, is_active: true } as MenuCategory);
    }
    order += 1;
    outDishes.push({
      id: `item-${slug}-x${order}`,
      restaurant_id: restaurantId,
      category_id: id,
      name,
      price,
      short_description: desc,
      full_description: desc,
      ingredients: ing.split(','),
      allergens: all.split('').map((c) => ALLERGEN[c]).filter(Boolean),
      dietary_flags: [FLAG[kind] || 'veg'],
      spice_level: spice,
      serving_size: 'Serves 1',
      image_url: IMG[img] || IMG.toast,
      is_available: true,
      is_signature: false,
      is_bestseller: false,
      is_chef_recommended: false,
      pairing_item_ids: [],
      sort_order: order
    } as unknown as MenuItem);
  });
  return { categories: outCats, dishes: outDishes };
}
