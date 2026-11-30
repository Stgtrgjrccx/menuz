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

/**
 * Menuz ships with NO built-in restaurants. Every restaurant enters the app when it is
 * onboarded (from HQ), so these starting lists are intentionally empty.
 */
export const SEED_RESTAURANTS: Restaurant[] = [];
export const SEED_TABLES: RestaurantTable[] = [];
export const SEED_CATEGORIES: MenuCategory[] = [];
export const SEED_MENU_ITEMS: MenuItem[] = [];
export const SEED_QUESTIONNAIRES: Record<string, RestaurantAiQuestionnaire> = {};
export const SEED_REVIEWS: CustomerReview[] = [];
export const SEED_CHALLENGES: ReviewChallenge[] = [];
export const SEED_REDEMPTIONS: ChallengeRedemption[] = [];
export const SEED_POS_CONFIGS: Record<string, PosIntegrationConfig> = {};
export const SEED_ORDERS: Order[] = [];
export const SEED_CAMPAIGNS: any[] = [];

/**
 * Shown only when no restaurant exists yet, so screens that expect "a current restaurant"
 * have something harmless to read. It is never listed to customers.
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
