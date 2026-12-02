import {
  Restaurant,
  RestaurantTable,
  MenuCategory,
  MenuItem,
  RestaurantAiQuestionnaire,
  CustomerReview,
  ReviewChallenge,
  ChallengeRedemption,
  PosIntegrationConfig,
  Order
} from '../types';
import { PUNE_RESTAURANT_DIRECTORY } from './puneRestaurantDirectory';
import { generateCuisineMenu } from './cuisineMenuGenerator';
import { LAUNCH_PARTNERS } from './partnerGeo';

/**
 * LAUNCH PARTNERS
 * ─────────────────────────────────────────────────────────────
 * The 15 restaurants in LAUNCH_PARTNERS (partnerGeo.ts) are treated as ONBOARDED on Menuz
 * until told to remove. Each gets everything the project knows about it:
 *   - details from the Pune directory (address, phone, cost for two, rating, photo, POS)
 *   - its map position, approximate Google rating and sample offer
 *   - 6 tables with QR codes, a menu (the scanned authentic Pune menu where one exists,
 *     otherwise a cuisine-based menu) and a review & win challenge
 * Remove a partner by deleting its row in LAUNCH_PARTNERS.
 */
const directoryEntry = (name: string, area: string) => {
  const same = PUNE_RESTAURANT_DIRECTORY.filter((d) => d.name === name);
  const word = area.toLowerCase().split(/[ ,]+/)[0];
  return same.find((d) => d.location.toLowerCase().includes(word)) || same[0];
};

const restaurants: Restaurant[] = [];
const tables: RestaurantTable[] = [];
const categories: MenuCategory[] = [];
const menuItems: MenuItem[] = [];
const challenges: ReviewChallenge[] = [];

for (const p of LAUNCH_PARTNERS) {
  const dir = directoryEntry(p.name, p.area);
  const id = `rest-${p.slug}`;
  const photo = dir?.imageUrl || '';
  restaurants.push({
    id,
    slug: p.slug,
    name: p.name,
    cuisine: dir?.cuisine || p.cuisine,
    location: dir?.location || `${p.area}, Pune`,
    address: dir?.address,
    avg_cost_for_two: dir?.avgCostForTwo,
    directory_rating: dir?.rating ?? p.rating,
    contact_phone: dir?.phone,
    status: 'active',
    is_menuz_partner: true,
    ordering_enabled: true,
    logo_url: photo,
    cover_image_url: photo,
    brand_logo_url: p.logo,
    brand_logo_with_name: p.logoWithName,
    brand_colors: { primary: '#F4511E', background: '#FFFFFF', text: '#141414', accent: '#2D4A3E' },
    currency: 'INR',
    tax_rate_percent: 5,
    google_place_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${dir?.address || p.area + ' Pune'}`)}`,
    pos_provider: dir?.posProvider || 'universal_api',
    aliases: dir?.aliases
  });

  const slug = p.slug;
  const table = (n: number, label: string, capacity: number, section: string): RestaurantTable => ({
    id: `tbl-${slug}-0${n}`,
    restaurant_id: id,
    label,
    public_token: `token-${slug}-0${n}`,
    is_active: true,
    capacity,
    section,
    status: 'vacant'
  });
  tables.push(
    table(1, 'Table 1', 4, 'Indoor Dining'),
    table(2, 'Table 2', 2, 'Indoor Dining'),
    table(3, 'Table 3', 6, 'Outdoor Patio'),
    table(4, 'Table 4', 4, 'Outdoor Patio'),
    table(5, 'VIP Booth 1', 8, 'VIP Dining'),
    table(6, 'Bar Counter 1', 2, 'Bar Lounge')
  );

  const menu = generateCuisineMenu(id, slug, dir?.cuisine || p.cuisine, p.name);
  categories.push(...menu.categories);
  menuItems.push(...(menu.dishes as MenuItem[]));

  challenges.push({
    id: `chal-${slug}-01`,
    restaurant_id: id,
    title: `⭐ ${p.name} Review & Win Challenge`,
    description: 'Share your dining feedback to win a complimentary house dessert or beverage!',
    reward_type: 'free_dessert',
    reward_item_name: 'Complimentary House Specialty',
    win_probability_percent: 100,
    is_active: true,
    terms: 'Valid on today’s dining bill for table orders.',
    redemption_code_prefix: `${slug.toUpperCase().slice(0, 4)}-WIN-`
  });
}

export const SEED_RESTAURANTS: Restaurant[] = restaurants;
export const SEED_TABLES: RestaurantTable[] = tables;
export const SEED_CATEGORIES: MenuCategory[] = categories;
export const SEED_MENU_ITEMS: MenuItem[] = menuItems;
export const SEED_QUESTIONNAIRES: Record<string, RestaurantAiQuestionnaire> = {};
export const SEED_REVIEWS: CustomerReview[] = [];
export const SEED_CHALLENGES: ReviewChallenge[] = challenges;
export const SEED_REDEMPTIONS: ChallengeRedemption[] = [];
export const SEED_POS_CONFIGS: Record<string, PosIntegrationConfig> = {};
export const SEED_ORDERS: Order[] = [];
export const SEED_CAMPAIGNS: any[] = [];

/**
 * Shown only when no restaurant exists at all, so screens that expect "a current
 * restaurant" have something harmless to read. It is never listed to customers.
 */
export const BLANK_RESTAURANT: Restaurant = {
  id: '',
  slug: '',
  name: 'No restaurant yet',
  cuisine: '',
  logo_url: '',
  brand_colors: { primary: '#F4511E', background: '#FFFFFF', text: '#141414', accent: '#2D4A3E' },
  currency: 'INR',
  tax_rate_percent: 5,
  google_place_url: ''
};
