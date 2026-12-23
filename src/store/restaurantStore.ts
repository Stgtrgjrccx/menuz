import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  MenuItem,
  DishGalleryImage,
  MenuCategory,
  RestaurantTable,
  Restaurant,
  Order,
  OrderStatus,
  SelectedOptionSnapshot,
  CustomerReview,
  ReviewChallenge,
  ChallengeRedemption,
  ReviewRewardsPortalConfig,
  PosIntegrationConfig,
  RestaurantAiQuestionnaire,
  OrderSource,
  SystemNotification,
  isWorkingWithMenuz
} from '../types';
import { Language } from '../utils/i18n';
import { getDinerProfile } from '../utils/dinerProfile';
import {
  SEED_RESTAURANTS,
  BLANK_RESTAURANT,
  SEED_TABLES,
  SEED_CATEGORIES,
  SEED_MENU_ITEMS,
  SEED_QUESTIONNAIRES,
  SEED_REVIEWS,
  SEED_CHALLENGES,
  SEED_REDEMPTIONS,
  SEED_POS_CONFIGS,
  SEED_ORDERS,
  SEED_CAMPAIGNS
} from '../data/seedData';
import { generateCuisineMenu } from '../data/cuisineMenuGenerator';
import { cloudSyncManager } from '../lib/cloudSyncManager';
import { getDishGalleryImages } from '../utils/dishPhotoUtils';


export interface CartItem {
  menu_item_id: string;
  name: string;
  price: number;
  quantity: number;
  image_url: string;
  selected_options: SelectedOptionSnapshot[];
  added_by_guest?: string;
}

export interface WhatsAppCampaign {
  id: string;
  campaign_name: string;
  message_template: string;
  target_restaurant_id?: string;
  recipients_count: number;
  sent_at: string;
  status: 'sent' | 'scheduled' | 'draft';
}

interface RestaurantStoreState {
  // Multi-tenant registry
  restaurants: Restaurant[];
  restaurant: Restaurant;
  currentRestaurantId: string;
  
  // Catalogs & Operational Entities
  tables: RestaurantTable[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  orders: Order[];
  reviews: CustomerReview[];
  challenges: ReviewChallenge[];
  redemptions: ChallengeRedemption[];
  posConfigs: Record<string, PosIntegrationConfig>;
  questionnaires: Record<string, RestaurantAiQuestionnaire>;
  campaigns: WhatsAppCampaign[];
  notifications: SystemNotification[];

  // Diner state
  cart: CartItem[];
  customerNotes: string;
  activeTable: RestaurantTable | null;
  activeOrderId: string | null;
  selectedLanguage: Language;
  setSelectedLanguage: (lang: Language) => void;
  deviceViewMode: 'phone' | 'mac';
  setDeviceViewMode: (mode: 'phone' | 'mac') => void;

  // Master Admin Actions
  addRestaurant: (restaurant: Restaurant) => void;
  updateRestaurant: (id: string, updates: Partial<Restaurant>) => void;
  toggleRestaurantStatus: (id: string) => void;
  deleteRestaurant: (id: string) => void;
  setCurrentRestaurant: (restaurantId: string) => void;

  // Table & Floor Plan Management
  addTable: (table: RestaurantTable) => void;
  updateTable: (id: string, updates: Partial<RestaurantTable>) => void;
  deleteTable: (id: string) => void;
  batchCreateTables: (restaurantId: string, count: number, startNumber?: number, section?: string, capacity?: number) => void;

  // Menu Management
  addMenuItem: (item: MenuItem) => void;
  addCategory: (category: MenuCategory) => void;
  updateMenuItem: (id: string, updates: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleItemAvailability: (itemId: string) => void;
  assignImageToItem: (itemId: string, imageUrl: string) => void;
  addDishImages: (itemId: string, newImages: Array<{ src: string; label?: string; code?: string } | string>) => void;
  removeDishImage: (itemId: string, imageSrc: string) => void;
  setPrimaryDishImage: (itemId: string, imageSrc: string) => void;
  addRestaurantPhotos: (restaurantId: string, photos: string[]) => void;
  removeRestaurantPhoto: (restaurantId: string, photoUrl: string) => void;
  setRestaurantCoverPhoto: (restaurantId: string, photoUrl: string) => void;

  // Reviews & Challenges
  addReview: (review: CustomerReview) => void;
  addChallenge: (challenge: ReviewChallenge) => void;
  toggleChallengeStatus: (id: string) => void;
  redeemVoucher: (voucherCode: string) => boolean;
  completeChallenge: (challengeId: string, customerName?: string, customerPhone?: string) => ChallengeRedemption | null;
  updateReviewRewardsConfig: (restaurantId: string, config: Partial<ReviewRewardsPortalConfig>) => void;

  // Marketing & WhatsApp
  sendWhatsAppCampaign: (campaign: Omit<WhatsAppCampaign, 'id' | 'sent_at'>) => void;

  // POS Integration
  triggerPosSync: (restaurantId: string) => void;
  simulateIncomingPosOrder: (restaurantId: string) => Order;

  // Notification System
  addSystemNotification: (notification: Omit<SystemNotification, 'id' | 'timestamp' | 'read'>) => void;
  markNotificationRead: (id: string) => void;
  clearAllNotifications: () => void;
  callWaiter: (restaurantId: string, tableId: string, tableLabel: string) => void;

  // Diner Ordering
  setCustomerNotes: (notes: string) => void;
  setActiveTable: (table: RestaurantTable | null) => void;
  setActiveOrderId: (orderId: string | null) => void;
  addItemToCart: (item: CartItem) => void;
  updateCartQuantity: (menuItemId: string, quantity: number) => void;
  removeCartItem: (menuItemId: string) => void;
  clearCart: () => void;
  placeOrder: (notes?: string, source?: OrderSource) => Order | null;
  advanceOrderStatus: (orderId: string) => void;

  // Reset
  resetToDefaults: () => void;
}

const DEDICATED_REST_KEY = 'menuz_custom_onboarded_restaurants';
const PERMANENT_VAULT_KEY = 'menuz_permanent_custom_restaurants_vault';
const DEDICATED_TABLES_KEY = 'menuz_custom_tables';
const DEDICATED_ITEMS_KEY = 'menuz_custom_menu_items';
const DEDICATED_CATEGORIES_KEY = 'menuz_custom_categories';
const DEDICATED_CHALLENGES_KEY = 'menuz_custom_challenges';

const STORAGE_KEY = 'menuz_master_cloud_storage_v21_stitch_design';

const LEGACY_STORAGE_KEYS = [
  'menuz_master_cloud_storage_v20_permanent_venues',
  'menuz_permanent_custom_restaurants_vault',
  'menuz_custom_onboarded_restaurants',
  'menuz_platform_cloud_storage_v16_enterprise_all_venues',
  'menuz_platform_storage_v15_cloud_sync_working_restaurants_only',
  'menuz-storage',
  'menuz_storage'
];

// Helper to detect if an entity is actually a dish or menu category rather than a real restaurant
export const isDishNameAsRestaurant = (r: Partial<Restaurant> | string | null | undefined): boolean => {
  if (!r) return true;
  const name = typeof r === 'string' ? r : r.name || '';
  const lower = name.trim().toLowerCase();
  if (!name.trim()) return true;

  if (typeof r === 'object') {
    const obj = r as any;
    // 1. Check dish-specific and category-specific properties
    if (
      obj.price !== undefined ||
      obj.category_id !== undefined ||
      obj.dietary_flags !== undefined ||
      obj.ingredients !== undefined ||
      obj.option_groups !== undefined ||
      obj.pairing_item_ids !== undefined ||
      obj.allergens !== undefined ||
      obj.chef_notes !== undefined ||
      obj.spice_level !== undefined ||
      obj.serving_size !== undefined ||
      obj.sort_order !== undefined ||
      obj.restaurant_id !== undefined
    ) {
      return true;
    }

    // 2. Check IDs that belong to categories, dishes, or tables
    if (
      obj.id &&
      (obj.id.startsWith('item-') ||
       obj.id.includes('dish-') ||
       obj.id.includes('menu-item') ||
       obj.id.startsWith('cat-') ||
       obj.id.startsWith('cat_') ||
       obj.id.includes('category') ||
       obj.id.startsWith('tbl-') ||
       obj.id.startsWith('table-'))
    ) {
      return true;
    }

    // 3. Genuine restaurants must not be discarded if location/cuisine is being updated
    // Only discard if price, category_id, or dish markers were present (handled above)
  }

  // 4. Exact names and substring patterns of menu categories and dishes
  const prohibitedPatterns = [
    // Menu Categories
    'clay oven (tandoor)',
    'clay oven',
    'tandoor',
    'breads & rice',
    'breads and rice',
    'breads',
    'beverages & desserts',
    'beverages and desserts',
    'beverages',
    'desserts',
    'antipasti & crudo',
    'antipasti and crudo',
    'antipasti',
    'crudo',
    'woodfired pizza',
    'wood fired pizza',
    'wood-fired pizza',
    'pizza',
    'handmade pasta',
    'pasta',
    'dolci & caffe',
    'dolci and caffe',
    'dolci',
    'appetizers',
    'heritage curries',
    'curries',
    'starters',
    'main course',
    'mains',
    'sides',
    // Common Dishes
    'dal makhani',
    'butter chicken',
    'biryani',
    'kulcha',
    'naan',
    'roti',
    'paratha',
    'tiramisu',
    'margherita',
    'tagliatelle',
    'potli samosa',
    'samosa',
    'kebab',
    'paneer tikka',
    'crispy signature starter',
    'head chef specialty main',
    'artisanal house dessert',
    'crispy truffle herb croquettes',
    'chef special slow-cooked curry bowl',
    'craft botanical refresher',
    'craft refresher',
    'house dessert',
    'signature starter',
    'specialty main',
    'slow-cooked dal makhani',
    'slow cooked dal makhani',
    'royal dal makhani'
  ];

  const restaurantKeywords = ['palace', 'kitchen', 'bistro', 'house', 'dhaba', 'cafe', 'café', 'restaurant', 'trattoria', 'corner', 'express', 'hub', 'darbar', 'punjab', 'pune', 'diner', 'lounge', 'bar', 'grill', 'bakery', 'brewpub', 'rooftop', 'resort', 'hotel'];
  const hasRestaurantKeyword = restaurantKeywords.some((kw) => lower.includes(kw));

  for (const pattern of prohibitedPatterns) {
    if (lower === pattern && !hasRestaurantKeyword) {
      return true;
    }
  }

  return false;
};

// Safe restaurant validator: ensures genuine restaurants are never discarded just because optional fields (like location or cuisine) are empty
// Retired restaurants: removed from Menuz for good. Any copy still saved in a browser
// from an older version is dropped here so it can never reappear.
const RETIRED_IDS = ['rest-saffron-house-01', 'rest-casa-bella-02'];
const RETIRED_SLUGS = ['saffron-house', 'casa-bella', 'casa-bella-trattoria'];

export const isValidRestaurantRecord = (r: any): boolean => {
  if (!r || typeof r !== 'object') return false;
  if (RETIRED_IDS.includes(r.id) || RETIRED_SLUGS.includes(r.slug)) return false;
  if (!r.id || typeof r.id !== 'string' || !r.id.trim()) return false;
  if (!r.name || typeof r.name !== 'string' || !r.name.trim()) return false;
  if (isDishNameAsRestaurant(r)) return false;
  return true;
};

// Normalizer: provides safe non-null defaults for optional metadata fields without deleting anything
// Fields the Menuz team owns for the launch restaurants (logo, Google review link, address...).
// A copy saved in a browser by an older version must never hide newer values.
const SEED_OWNED_FIELDS = ['brand_logo_url', 'brand_logo_with_name', 'google_place_id', 'google_place_url', 'address', 'avg_cost_for_two', 'directory_rating'] as const;

export const normalizeRestaurantRecord = (r: any): Restaurant => {
  const seed: any = SEED_RESTAURANTS.find((s) => s.id === r?.id);
  const fresh: any = {};
  if (seed) for (const k of SEED_OWNED_FIELDS) if (seed[k] !== undefined) fresh[k] = seed[k];
  return {
    ...r,
    ...fresh,
    id: String(r.id),
    name: String(r.name),
    slug: r.slug || r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    location: r.location || '',
    cuisine: r.cuisine || '',
    status: r.status || 'active',
    is_menuz_partner: r.is_menuz_partner !== undefined ? r.is_menuz_partner : true
  };
};

// Helper to safely recover only authentic onboarded restaurants from localStorage
export const getInitialPersistedRestaurants = (): Restaurant[] => {
  if (typeof window === 'undefined' || !window.localStorage) return SEED_RESTAURANTS;
  
  const foundMap = new Map<string, Restaurant>();

  // 1. Seed base
  for (const r of SEED_RESTAURANTS) {
    if (isValidRestaurantRecord(r)) {
      foundMap.set(r.id, normalizeRestaurantRecord(r));
    }
  }

  // 2. Read from permanent vault & dedicated keys ONLY
  for (const vKey of [PERMANENT_VAULT_KEY, DEDICATED_REST_KEY]) {
    try {
      const raw = localStorage.getItem(vKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const r of parsed) {
            if (isValidRestaurantRecord(r)) {
              foundMap.set(r.id, normalizeRestaurantRecord(r));
            }
          }
        }
      }
    } catch (e) {}
  }

  const result = Array.from(foundMap.values());
  try {
    localStorage.setItem(DEDICATED_REST_KEY, JSON.stringify(result));
    localStorage.setItem(
      PERMANENT_VAULT_KEY,
      JSON.stringify(result.filter((r) => !SEED_RESTAURANTS.some((s) => s.id === r.id)))
    );

    // Deep purge any dish/category items from all existing restaurant storage keys
    for (const key of [PERMANENT_VAULT_KEY, DEDICATED_REST_KEY, ...LEGACY_STORAGE_KEYS, STORAGE_KEY]) {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(isValidRestaurantRecord).map(normalizeRestaurantRecord);
          localStorage.setItem(key, JSON.stringify(cleaned));
        } else if (parsed?.state?.restaurants) {
          parsed.state.restaurants = parsed.state.restaurants
            .filter(isValidRestaurantRecord)
            .map(normalizeRestaurantRecord);
          if (isDishNameAsRestaurant(parsed.state.restaurant) || !parsed.state.restaurants.some((r: any) => r.id === parsed.state.restaurant?.id)) {
            parsed.state.restaurant = parsed.state.restaurants[0] || BLANK_RESTAURANT;
            parsed.state.currentRestaurantId = parsed.state.restaurant?.id || '';
          }
          localStorage.setItem(key, JSON.stringify(parsed));
        }
      }
    }
  } catch (e) {}

  return result;
};

// Safe client-side active localStorage sanitation targeting ONLY restaurant-dedicated keys
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    const targetRestaurantKeys = [PERMANENT_VAULT_KEY, DEDICATED_REST_KEY, STORAGE_KEY];
    for (const key of targetRestaurantKeys) {
      const raw = localStorage.getItem(key);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter(isValidRestaurantRecord).map(normalizeRestaurantRecord);
            if (cleaned.length !== parsed.length) {
              localStorage.setItem(key, JSON.stringify(cleaned));
            }
          } else if (parsed?.state?.restaurants) {
            const prevLen = parsed.state.restaurants.length;
            parsed.state.restaurants = parsed.state.restaurants
              .filter(isValidRestaurantRecord)
              .map(normalizeRestaurantRecord);
            if (isDishNameAsRestaurant(parsed.state.restaurant) || !parsed.state.restaurants.some((r: any) => r.id === parsed.state.restaurant?.id)) {
              parsed.state.restaurant = parsed.state.restaurants[0] || BLANK_RESTAURANT;
              parsed.state.currentRestaurantId = parsed.state.restaurant?.id || '';
            }
            if (parsed.state.restaurants.length !== prevLen) {
              localStorage.setItem(key, JSON.stringify(parsed));
            }
          }
        } catch (err) {}
      }
    }
  } catch (e) {}
}

const getInitialPersistedTables = (): RestaurantTable[] => {
  if (typeof window === 'undefined' || !window.localStorage) return SEED_TABLES;
  const map = new Map<string, RestaurantTable>();
  try {
    const raw = localStorage.getItem(DEDICATED_TABLES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const t of parsed) if (t?.id) map.set(t.id, t);
      }
    }
  } catch (e) {}
  // Ensure SEED_TABLES take precedence so launch restaurants immediately have their distinct layouts
  for (const t of SEED_TABLES) {
    map.set(t.id, { ...(map.get(t.id) || {}), ...t });
  }
  return Array.from(map.values());
};

const cleanDishItem = (m: MenuItem, restNames: string[] = []): MenuItem => {
  if (!m || !m.name) return m;
  let newName = m.name;
  if (newName.includes('Crispy Signature Starter')) {
    newName = 'Crispy Truffle Herb Croquettes';
  }
  if (newName.includes('Head Chef Specialty Main')) {
    newName = 'Chef Special Slow-Cooked Curry Bowl';
  }
  for (const rName of restNames) {
    if (rName && newName.toLowerCase().startsWith(rName.toLowerCase() + ' ')) {
      newName = newName.slice(rName.length).trim();
    }
  }
  return {
    ...m,
    name: newName,
    price: typeof m.price === 'number' && !isNaN(m.price) ? m.price : Number(m.price) || 0,
    dietary_flags: Array.isArray(m.dietary_flags) ? m.dietary_flags : ['Vegetarian'],
    ingredients: Array.isArray(m.ingredients) ? m.ingredients : [],
    allergens: Array.isArray(m.allergens) ? m.allergens : [],
    option_groups: Array.isArray(m.option_groups) ? m.option_groups : [],
    is_available: m.is_available !== false,
    gallery_images: (Array.isArray(m.gallery_images) && m.gallery_images.length >= 3)
      ? m.gallery_images
      : getDishGalleryImages(m)
  };
};

const getInitialPersistedMenuItems = (knownRestaurants: Restaurant[] = []): MenuItem[] => {
  const restNames = [
    ...SEED_RESTAURANTS.map((r) => r.name),
    ...knownRestaurants.map((r) => r.name)
  ];
  if (typeof window === 'undefined' || !window.localStorage) {
    return SEED_MENU_ITEMS.map((m) => cleanDishItem(m, restNames));
  }
  const map = new Map<string, MenuItem>();
  for (const m of SEED_MENU_ITEMS) map.set(m.id, cleanDishItem(m, restNames));
  try {
    const raw = localStorage.getItem(DEDICATED_ITEMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const m of parsed) if (m?.id) map.set(m.id, cleanDishItem(m, restNames));
      }
    }
  } catch (e) {}
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.state?.menuItems)) {
          for (const m of parsed.state.menuItems) {
            if (m?.id && !map.has(m.id)) map.set(m.id, cleanDishItem(m, restNames));
          }
        }
      }
    } catch (e) {}
  }
  return Array.from(map.values());
};

const getInitialPersistedCategories = (): MenuCategory[] => {
  if (typeof window === 'undefined' || !window.localStorage) return SEED_CATEGORIES;
  const map = new Map<string, MenuCategory>();
  for (const c of SEED_CATEGORIES) map.set(c.id, c);
  try {
    const raw = localStorage.getItem(DEDICATED_CATEGORIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const c of parsed) if (c?.id) map.set(c.id, c);
      }
    }
  } catch (e) {}
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.state?.categories)) {
          for (const c of parsed.state.categories) if (c?.id && !map.has(c.id)) map.set(c.id, c);
        }
      }
    } catch (e) {}
  }
  return Array.from(map.values());
};

const initialRestaurants = getInitialPersistedRestaurants();
const initialTables = getInitialPersistedTables();
const initialMenuItems = getInitialPersistedMenuItems(initialRestaurants);
const initialCategories = getInitialPersistedCategories();

export const useRestaurantStore = create<RestaurantStoreState>()(
  persist(
    (set, get) => ({
      restaurants: initialRestaurants,
      restaurant: initialRestaurants[0] || BLANK_RESTAURANT,
      currentRestaurantId: initialRestaurants[0]?.id || BLANK_RESTAURANT.id,
      tables: initialTables,
      categories: initialCategories,
      menuItems: initialMenuItems,
      orders: SEED_ORDERS,
      reviews: SEED_REVIEWS,
      challenges: SEED_CHALLENGES,
      redemptions: SEED_REDEMPTIONS,
      posConfigs: SEED_POS_CONFIGS,
      questionnaires: SEED_QUESTIONNAIRES,
      campaigns: SEED_CAMPAIGNS,
      notifications: [],

      cart: [],
      customerNotes: '',
      activeTable: null,
      activeOrderId: null,
      selectedLanguage: 'en',
      setSelectedLanguage: (lang) => set({ selectedLanguage: lang }),
      deviceViewMode: (typeof window !== 'undefined' && window.innerWidth < 768) ? 'phone' : 'mac',
      setDeviceViewMode: (mode) => set({ deviceViewMode: mode }),

      // Restaurant Registry Actions
      addRestaurant: (newRestInput) => {
        const newRest: Restaurant = {
          ...newRestInput,
          is_menuz_partner: true,
          status: 'active'
        };
        const cleanSlug = newRest.slug;
        const newTables: RestaurantTable[] = [
          { id: `tbl-${cleanSlug}-01`, restaurant_id: newRest.id, label: 'Table 1', public_token: `token-${cleanSlug}-01`, is_active: true, capacity: 4, section: 'Indoor Dining', status: 'vacant' },
          { id: `tbl-${cleanSlug}-02`, restaurant_id: newRest.id, label: 'Table 2', public_token: `token-${cleanSlug}-02`, is_active: true, capacity: 2, section: 'Indoor Dining', status: 'vacant' },
          { id: `tbl-${cleanSlug}-03`, restaurant_id: newRest.id, label: 'Table 3', public_token: `token-${cleanSlug}-03`, is_active: true, capacity: 6, section: 'Outdoor Patio', status: 'vacant' },
          { id: `tbl-${cleanSlug}-04`, restaurant_id: newRest.id, label: 'Table 4', public_token: `token-${cleanSlug}-04`, is_active: true, capacity: 4, section: 'Outdoor Patio', status: 'vacant' },
          { id: `tbl-${cleanSlug}-05`, restaurant_id: newRest.id, label: 'VIP Booth 1', public_token: `token-${cleanSlug}-05`, is_active: true, capacity: 8, section: 'VIP Dining', status: 'vacant' },
          { id: `tbl-${cleanSlug}-06`, restaurant_id: newRest.id, label: 'Bar Counter 1', public_token: `token-${cleanSlug}-06`, is_active: true, capacity: 2, section: 'Bar Lounge', status: 'vacant' }
        ];

        const generatedMenu = generateCuisineMenu(
          newRest.id,
          cleanSlug,
          newRest.cuisine,
          newRest.name
        );
        const newCategories: MenuCategory[] = generatedMenu.categories;
        const newDishes: MenuItem[] = generatedMenu.dishes;


        const newChallenge: ReviewChallenge = {
          id: `chal-${cleanSlug}-01`,
          restaurant_id: newRest.id,
          title: `⭐ ${newRest.name} Review & Win Challenge`,
          description: 'Share your dining feedback on Google to win a complimentary house dessert or beverage!',
          reward_type: 'free_dessert',
          reward_item_name: 'Complimentary House Specialty',
          win_probability_percent: 100,
          is_active: true,
          terms: 'Valid on today’s dining bill for table orders.',
          redemption_code_prefix: `${cleanSlug.toUpperCase().slice(0, 4)}-WIN-`
        };

        const notif: SystemNotification = {
          id: 'notif_onboard_' + Date.now(),
          type: 'order_placed',
          restaurant_id: newRest.id,
          message: `🎉 ${newRest.name} Successfully Onboarded with ${newTables.length} tables, ${newDishes.length} menu dishes, and Google Review Challenge.`,
          timestamp: new Date().toISOString(),
          read: false
        };

        const updatedRestaurants = [newRest, ...get().restaurants.filter((r) => r.id !== newRest.id)];
        const updatedTables = [...get().tables, ...newTables];
        const updatedCategories = [...get().categories, ...newCategories];
        const updatedMenuItems = [...get().menuItems, ...newDishes];
        const updatedChallenges = [newChallenge, ...get().challenges];

        // Synchronous write to localStorage to guarantee zero data loss on refresh
        try {
          localStorage.setItem(DEDICATED_REST_KEY, JSON.stringify(updatedRestaurants));
          localStorage.setItem(DEDICATED_TABLES_KEY, JSON.stringify(updatedTables));
          localStorage.setItem(DEDICATED_ITEMS_KEY, JSON.stringify(updatedMenuItems));
          localStorage.setItem(DEDICATED_CATEGORIES_KEY, JSON.stringify(updatedCategories));
          localStorage.setItem(DEDICATED_CHALLENGES_KEY, JSON.stringify(updatedChallenges));
          const onlyCustom = updatedRestaurants.filter((r) => !SEED_RESTAURANTS.some((s) => s.id === r.id));
          localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(onlyCustom));
        } catch (e) {
          console.error('Failed to sync to dedicated storage:', e);
        }

        set((state) => ({
          restaurants: updatedRestaurants,
          restaurant: newRest,
          currentRestaurantId: newRest.id,
          tables: updatedTables,
          categories: updatedCategories,
          menuItems: updatedMenuItems,
          challenges: updatedChallenges,
          notifications: [notif, ...state.notifications]
        }));
      },

      updateRestaurant: (id, updates) => {
        set((state) => {
          const updatedRestaurants = state.restaurants.map((r) => (r.id === id ? { ...r, ...updates } : r));
          try {
            localStorage.setItem(DEDICATED_REST_KEY, JSON.stringify(updatedRestaurants));
          } catch (e) {}
          return {
            restaurants: updatedRestaurants,
            restaurant: state.restaurant?.id === id ? { ...state.restaurant, ...updates } : state.restaurant
          };
        });
      },

      toggleRestaurantStatus: (id) => {
        set((state) => {
          const updatedRestaurants: Restaurant[] = state.restaurants.map((r) =>
            r.id === id ? { ...r, status: (r.status === 'active' ? 'inactive' : 'active') as 'active' | 'inactive' } : r
          );
          try {
            localStorage.setItem(DEDICATED_REST_KEY, JSON.stringify(updatedRestaurants));
          } catch (e) {}
          return { restaurants: updatedRestaurants };
        });
      },

      deleteRestaurant: (id) => {
        set((state) => {
          const updated = state.restaurants.filter((r) => r.id !== id);
          try {
            localStorage.setItem(DEDICATED_REST_KEY, JSON.stringify(updated));
            const customOnly = updated.filter(
              (r) => !SEED_RESTAURANTS.some((s) => s.id === r.id) && !isDishNameAsRestaurant(r)
            );
            localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(customOnly));

            // Also clean from all legacy and current storage keys
            for (const key of [PERMANENT_VAULT_KEY, DEDICATED_REST_KEY, ...LEGACY_STORAGE_KEYS, STORAGE_KEY]) {
              const raw = localStorage.getItem(key);
              if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                  localStorage.setItem(key, JSON.stringify(parsed.filter((item) => item.id !== id)));
                } else if (parsed?.state?.restaurants) {
                  parsed.state.restaurants = parsed.state.restaurants.filter((item: any) => item.id !== id);
                  if (parsed.state.restaurant?.id === id) {
                    parsed.state.restaurant = updated[0] || BLANK_RESTAURANT;
                    parsed.state.currentRestaurantId = parsed.state.restaurant?.id || '';
                  }
                  localStorage.setItem(key, JSON.stringify(parsed));
                }
              }
            }
          } catch (e) {}

          const nextRest = updated[0] || BLANK_RESTAURANT;
          return {
            restaurants: updated,
            restaurant: state.restaurant?.id === id ? nextRest : state.restaurant,
            currentRestaurantId: state.restaurant?.id === id ? (nextRest?.id || '') : state.currentRestaurantId
          };
        });
      },

      setCurrentRestaurant: (restaurantId) => {
        const target = get().restaurants.find((r) => r.id === restaurantId) || get().restaurants[0];
        set({ currentRestaurantId: restaurantId, restaurant: target });
      },

      // Table & Floor Plan Management Actions
      addTable: (table) => {
        set((state) => ({
          tables: [...state.tables, table]
        }));
      },

      updateTable: (id, updates) => {
        set((state) => ({
          tables: state.tables.map((t) => (t.id === id ? { ...t, ...updates } : t))
        }));
      },

      deleteTable: (id) => {
        set((state) => ({
          tables: state.tables.filter((t) => t.id !== id)
        }));
      },

      batchCreateTables: (restaurantId, count, startNumber = 1, section = 'Indoor Dining', capacity = 4) => {
        const targetRest = get().restaurants.find((r) => r.id === restaurantId);
        const slug = targetRest?.slug || 'venue';
        const newBatch: RestaurantTable[] = [];

        for (let i = 0; i < count; i++) {
          const num = startNumber + i;
          newBatch.push({
            id: `tbl-${slug}-batch-${num}-${Date.now()}`,
            restaurant_id: restaurantId,
            label: `Table ${num}`,
            public_token: `token-${slug}-tbl-${num}`,
            is_active: true,
            capacity: capacity,
            section: section,
            status: 'vacant'
          });
        }

        set((state) => ({
          tables: [...state.tables, ...newBatch]
        }));
      },

      // Menu Actions
      addMenuItem: (item) => {
        set((state) => ({
          menuItems: [item, ...state.menuItems]
        }));
      },

      addCategory: (category) => {
        set((state) => ({
          categories: [...state.categories, category]
        }));
      },

      updateMenuItem: (id, updates) => {
        set((state) => {
          const exists = state.menuItems.some((item) => item.id === id);
          if (exists) {
            return {
              menuItems: state.menuItems.map((item) => (item.id === id ? { ...item, ...updates } : item))
            };
          }
          const fallbackDishes = generateCuisineMenu(
            state.restaurant.id,
            state.restaurant.slug || 'venue',
            state.restaurant.cuisine,
            state.restaurant.name
          ).dishes;
          const merged = fallbackDishes.map((d) => (d.id === id ? { ...d, ...updates } : d));
          return {
            menuItems: [...state.menuItems, ...merged]
          };
        });
      },

      deleteMenuItem: (id) => {
        set((state) => ({
          menuItems: state.menuItems.filter((item) => item.id !== id)
        }));
      },

      toggleItemAvailability: (itemId) => {
        set((state) => ({
          menuItems: state.menuItems.map((item) =>
            item.id === itemId ? { ...item, is_available: !item.is_available } : item
          )
        }));
      },

      assignImageToItem: (itemId, imageUrl) => {
        set((state) => ({
          menuItems: state.menuItems.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  image_url: imageUrl,
                  gallery_images: item.gallery_images?.some((g) => g.src === imageUrl)
                    ? item.gallery_images
                    : [{ src: imageUrl, label: 'Main Presentation', code: '# 01' }, ...(item.gallery_images || [])]
                }
              : item
          )
        }));
      },

      addDishImages: (itemId, newImages) => {
        set((state) => {
          const updatedItems = state.menuItems.map((item) => {
            if (item.id !== itemId) return item;

            const existing = item.gallery_images && item.gallery_images.length > 0
              ? [...item.gallery_images]
              : item.image_url
                ? [{ src: item.image_url, label: 'Main View', code: '# 01' }]
                : [];

            const formatted: DishGalleryImage[] = newImages.map((img, idx) => {
              const src = typeof img === 'string' ? img : img.src;
              const label = typeof img === 'string' ? `Angle View ${existing.length + idx + 1}` : (img.label || `Angle View ${existing.length + idx + 1}`);
              const code = typeof img === 'string' ? `# 0${existing.length + idx + 1}` : (img.code || `# 0${existing.length + idx + 1}`);
              return { src, label, code };
            });

            const merged = [...existing];
            formatted.forEach((f) => {
              if (f.src && !merged.some((m) => m.src.trim() === f.src.trim())) {
                merged.push(f);
              }
            });

            // Re-index all codes accurately
            const relabeled = merged.map((g, idx) => ({
              ...g,
              code: `# 0${idx + 1}`,
              label: idx === 0 && (!g.label || g.label.startsWith('Angle') || g.label.startsWith('View')) ? 'Main View' : g.label
            }));

            const mainImg = item.image_url || relabeled[0]?.src || '';

            return {
              ...item,
              image_url: mainImg,
              gallery_images: relabeled
            };
          });

          try {
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.setItem(DEDICATED_ITEMS_KEY, JSON.stringify(updatedItems));
            }
          } catch (e) {}

          return { menuItems: updatedItems };
        });
      },

      removeDishImage: (itemId, imageSrc) => {
        set((state) => {
          const updatedItems = state.menuItems.map((item) => {
            if (item.id !== itemId) return item;

            // Collect all existing photos for this dish
            let existing: DishGalleryImage[] = [];
            if (item.gallery_images && item.gallery_images.length > 0) {
              existing = [...item.gallery_images];
            } else if (item.image_url) {
              existing = [{ src: item.image_url, label: 'Main View', code: '# 01' }];
            }

            // Filter out by exact or trimmed src
            const filtered = existing.filter(
              (g) => g.src !== imageSrc && g.src.trim() !== imageSrc.trim()
            );

            // Re-label remaining items with clean serial codes
            const relabeled = filtered.map((g, idx) => ({
              ...g,
              code: `# 0${idx + 1}`,
              label: idx === 0 && (!g.label || g.label.startsWith('Angle') || g.label.startsWith('View')) ? 'Main View' : g.label
            }));

            // Determine new primary image_url
            let newMain = '';
            if (relabeled.length > 0) {
              if (item.image_url === imageSrc || !relabeled.some((g) => g.src === item.image_url)) {
                newMain = relabeled[0].src;
              } else {
                newMain = item.image_url;
              }
            } else {
              newMain = '';
            }

            return {
              ...item,
              image_url: newMain,
              gallery_images: relabeled
            };
          });

          try {
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.setItem(DEDICATED_ITEMS_KEY, JSON.stringify(updatedItems));
            }
          } catch (e) {}

          return { menuItems: updatedItems };
        });
      },

      setPrimaryDishImage: (itemId, imageSrc) => {
        set((state) => {
          const updatedItems = state.menuItems.map((item) => {
            if (item.id !== itemId) return item;

            let existing: DishGalleryImage[] = [];
            if (item.gallery_images && item.gallery_images.length > 0) {
              existing = [...item.gallery_images];
            } else if (item.image_url) {
              existing = [{ src: item.image_url, label: 'Main View', code: '# 01' }];
            }

            // Ensure chosen image is in list
            if (!existing.some((g) => g.src === imageSrc || g.src.trim() === imageSrc.trim())) {
              existing.unshift({ src: imageSrc, label: 'Main View', code: '# 01' });
            }

            const chosen = existing.find((g) => g.src === imageSrc || g.src.trim() === imageSrc.trim())!;
            const others = existing.filter((g) => g.src !== imageSrc && g.src.trim() !== imageSrc.trim());

            // Reorder chosen to position 0 (first) and re-index codes
            const reordered: DishGalleryImage[] = [
              {
                ...chosen,
                label: chosen.label && !chosen.label.startsWith('Angle') && !chosen.label.startsWith('View') ? chosen.label : 'Main View',
                code: '# 01'
              },
              ...others.map((o, idx) => ({
                ...o,
                code: `# 0${idx + 2}`,
                label: o.label === 'Main View' || !o.label ? `Angle View ${idx + 2}` : o.label
              }))
            ];

            return {
              ...item,
              image_url: imageSrc,
              gallery_images: reordered
            };
          });

          try {
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.setItem(DEDICATED_ITEMS_KEY, JSON.stringify(updatedItems));
            }
          } catch (e) {}

          return { menuItems: updatedItems };
        });
      },

      addRestaurantPhotos: (restaurantId, photos) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) => {
            if (r.id !== restaurantId) return r;
            const existing = r.ambiance_photos || [];
            const merged = [...existing, ...photos.filter((p) => !existing.includes(p))];
            return {
              ...r,
              ambiance_photos: merged,
              cover_image_url: r.cover_image_url || merged[0] || r.logo_url
            };
          })
        }));
      },

      removeRestaurantPhoto: (restaurantId, photoUrl) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) => {
            if (r.id !== restaurantId) return r;
            const filtered = (r.ambiance_photos || []).filter((p) => p !== photoUrl);
            return {
              ...r,
              ambiance_photos: filtered,
              cover_image_url: r.cover_image_url === photoUrl ? (filtered[0] || r.logo_url) : r.cover_image_url
            };
          })
        }));
      },

      setRestaurantCoverPhoto: (restaurantId, photoUrl) => {
        set((state) => ({
          restaurants: state.restaurants.map((r) => {
            if (r.id !== restaurantId) return r;
            return {
              ...r,
              cover_image_url: photoUrl
            };
          })
        }));
      },

      // Reviews & Challenges
      addReview: (review) => {
        set((state) => ({
          reviews: [review, ...state.reviews]
        }));
        try { (window as any).__menuzReviewHook?.(review); } catch { /* optional */ }
      },

      addChallenge: (challenge) => {
        set((state) => ({
          challenges: [challenge, ...state.challenges]
        }));
      },

      toggleChallengeStatus: (id) => {
        set((state) => ({
          challenges: state.challenges.map((c) =>
            c.id === id ? { ...c, is_active: !c.is_active } : c
          )
        }));
      },

      redeemVoucher: (voucherCode) => {
        const redemptions = get().redemptions;
        const exists = redemptions.some((r) => r.voucher_code === voucherCode && r.status === 'unclaimed');
        if (exists) {
          set((state) => ({
            redemptions: state.redemptions.map((r) =>
              r.voucher_code === voucherCode ? { ...r, status: 'redeemed', redeemed_at: new Date().toISOString() } : r
            )
          }));
          return true;
        }
        return false;
      },

      completeChallenge: (challengeId, customerName = 'Guest Diner', customerPhone = '+91 98765 43210') => {
        const state = get();
        const chal = state.challenges.find((c) => c.id === challengeId);
        if (!chal) return null;

        const targetRest = state.restaurants.find((r) => r.id === chal.restaurant_id) || state.restaurant;
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const code = `${chal.redemption_code_prefix || 'WIN-'}${randomNum}`;

        const restItems = state.menuItems.filter((i) => i.restaurant_id === targetRest.id && i.is_available);
        const randomItem = restItems[Math.floor(Math.random() * restItems.length)] || state.menuItems[0];

        const newRedemption: ChallengeRedemption = {
          id: 'redempt_' + Date.now(),
          restaurant_id: chal.restaurant_id,
          review_id: 'rev_' + Date.now(),
          customer_name: customerName,
          voucher_code: code,
          reward_item_name: chal.reward_item_name || 'Chef Specialty Dessert',
          status: 'unclaimed',
          created_at: new Date().toISOString()
        };

        const notification: SystemNotification = {
          id: 'notif_chal_' + Date.now(),
          restaurant_id: chal.restaurant_id,
          type: 'challenge_complete',
          message: `🎁 ${customerName} won "${newRedemption.reward_item_name}" (${code})`,
          timestamp: new Date().toISOString(),
          read: false
        };

        set((s) => ({
          redemptions: [newRedemption, ...s.redemptions],
          notifications: [notification, ...s.notifications]
        }));

        return newRedemption;
      },

      updateReviewRewardsConfig: (restaurantId, configUpdate) => {
        set((state) => {
          const updatedRestaurants = state.restaurants.map((r) => {
            if (r.id !== restaurantId) return r;
            const currentConfig = r.review_rewards_config || {
              enabled: true,
              google_place_url: r.google_place_url || '',
              min_rating_for_google: 4,
              private_escalation_enabled: true,
              reward_type: 'percent_discount' as const,
              discount_percentage: 15,
              flat_discount_amount: 100,
              free_item_name: 'Chef Treat',
              minimum_bill_amount: 500,
              validity_hours: 24,
              promo_code_prefix: `WIN-${r.slug?.toUpperCase() || 'TREAT'}`,
              active_game: 'spin_wheel' as const,
              allow_player_choice: true,
              games: {
                spin_wheel: { enabled: true, slices: [] },
                scratch_card: { enabled: true, hidden_prize: '15% Off Total Bill', card_title: 'Lucky Scratch Card', scratch_percent_required: 40 },
                mystery_box: { enabled: true, boxes: [] },
                lucky_dice: { enabled: true, target_sum: 7, grand_prize: '20% Off', runner_up_prize: 'Free Drink' }
              }
            };
            return {
              ...r,
              review_rewards_config: {
                ...currentConfig,
                ...configUpdate,
                games: {
                  ...currentConfig.games,
                  ...(configUpdate.games || {})
                }
              }
            };
          });

          const currentActive = state.restaurant;
          const updatedActive =
            currentActive.id === restaurantId
              ? updatedRestaurants.find((r) => r.id === restaurantId) || currentActive
              : currentActive;

          return {
            restaurants: updatedRestaurants,
            restaurant: updatedActive
          };
        });
      },

      sendWhatsAppCampaign: (campaign) => {
        const newCamp: WhatsAppCampaign = {
          ...campaign,
          id: 'camp_' + Date.now(),
          sent_at: new Date().toISOString(),
          status: 'sent'
        };
        set((state) => ({
          campaigns: [newCamp, ...state.campaigns]
        }));
      },

      triggerPosSync: (restaurantId) => {
        set((state) => {
          const currentConfig = state.posConfigs[restaurantId];
          if (!currentConfig) return state;

          return {
            posConfigs: {
              ...state.posConfigs,
              [restaurantId]: {
                ...currentConfig,
                last_sync_time: new Date().toISOString(),
                connection_status: 'connected'
              }
            }
          };
        });
      },

      simulateIncomingPosOrder: (restaurantId) => {
        const state = get();
        const targetRest = state.restaurants.find((r) => r.id === restaurantId) || state.restaurant;
        const availableItems = state.menuItems.filter((i) => i.restaurant_id === targetRest.id && i.is_available);
        const randomItem = availableItems[0] || state.menuItems[0];
        const orderId = 'pos_ord_' + Date.now().toString().slice(-4);
        const price = randomItem ? randomItem.price : 450;

        const simulatedOrder: Order = {
          id: orderId,
          restaurant_id: targetRest.id,
          table_id: 'tbl-01',
          table_label: 'Table 1',
          anonymous_session_id: 'session_pos_' + Date.now(),
          order_number: 'POS-' + Date.now().toString().slice(-4),
          source: 'pos',
          status: 'received',
          currency: 'INR',
          subtotal_amount: price,
          tax_amount: (price * (targetRest.tax_rate_percent || 5)) / 100,
          total_amount: price + (price * (targetRest.tax_rate_percent || 5)) / 100,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          items: [
            {
              id: 'pos_item_1',
              order_id: orderId,
              menu_item_id: randomItem ? randomItem.id : 'item-app-1',
              item_name_snapshot: randomItem ? randomItem.name : 'Chef Specialty',
              unit_price_snapshot: price,
              quantity: 1,
              selected_options_snapshot: [],
              line_total_amount: price
            }
          ]
        };

        set((s) => ({
          orders: [simulatedOrder, ...s.orders]
        }));

        return simulatedOrder;
      },

      // Diner Ordering Actions
      setCustomerNotes: (notes) => set({ customerNotes: notes }),
      setActiveTable: (table) => set({ activeTable: table }),
      setActiveOrderId: (orderId) => set({ activeOrderId: orderId }),

      addItemToCart: (newItem) => {
        // Ordering needs a table that was scanned (QR or NFC). Browsing from the home screen has no table.
        if (!get().activeTable) return;
        set((state) => {
          const existingIndex = state.cart.findIndex(
            (c) =>
              c.menu_item_id === newItem.menu_item_id &&
              JSON.stringify(c.selected_options) === JSON.stringify(newItem.selected_options)
          );

          if (existingIndex > -1) {
            const updated = [...state.cart];
            updated[existingIndex].quantity += newItem.quantity;
            return { cart: updated };
          }
          return { cart: [...state.cart, newItem] };
        });
      },

      updateCartQuantity: (menuItemId, quantity) => {
        set((state) => {
          if (quantity <= 0) {
            return { cart: state.cart.filter((i) => i.menu_item_id !== menuItemId) };
          }
          return {
            cart: state.cart.map((i) =>
              i.menu_item_id === menuItemId ? { ...i, quantity } : i
            )
          };
        });
      },

      removeCartItem: (menuItemId) => {
        set((state) => ({
          cart: state.cart.filter((i) => i.menu_item_id !== menuItemId)
        }));
      },

      clearCart: () => set({ cart: [], customerNotes: '' }),

      placeOrder: (notes = '', source = 'menuz') => {
        const state = get();
        if (state.cart.length === 0) return null;
        if (source === 'menuz' && !state.activeTable) return null;

        const currentRest = state.restaurant;
        const currentTable = state.activeTable;

        const subtotal = state.cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
        const tax = (subtotal * (currentRest.tax_rate_percent || 5)) / 100;
        const grandTotal = subtotal + tax;

        const orderId = 'ord_' + Date.now().toString().slice(-6);

        const newOrder: Order = {
          id: orderId,
          restaurant_id: currentRest.id,
          table_id: currentTable?.id || 'tbl-walkin',
          table_label: currentTable?.label || 'Direct Table',
          anonymous_session_id: 'session_' + Date.now(),
          order_number: 'ORD-' + Date.now().toString().slice(-4),
          source: source,
          status: 'received',
          currency: 'INR',
          subtotal_amount: subtotal,
          tax_amount: tax,
          total_amount: grandTotal,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          customer_notes: notes || state.customerNotes,
          diner_id: getDinerProfile()?.id,
          diner_name: getDinerProfile()?.name,
          items: state.cart.map((cartItem, idx) => ({
            id: `item_${orderId}_${idx}`,
            order_id: orderId,
            menu_item_id: cartItem.menu_item_id,
            item_name_snapshot: cartItem.name,
            unit_price_snapshot: cartItem.price,
            quantity: cartItem.quantity,
            selected_options_snapshot: cartItem.selected_options,
            line_total_amount: cartItem.price * cartItem.quantity
          }))
        };

        const notification: SystemNotification = {
          id: 'notif_order_' + Date.now(),
          restaurant_id: currentRest.id,
          table_id: currentTable?.id,
          table_label: currentTable?.label,
          type: 'order_placed',
          message: `🛒 New order received from ${currentTable?.label || 'Table'}: ₹${grandTotal.toFixed(2)}`,
          timestamp: new Date().toISOString(),
          read: false
        };

        set((s) => ({
          orders: [newOrder, ...s.orders],
          cart: [],
          customerNotes: '',
          activeOrderId: orderId,
          notifications: [notification, ...s.notifications]
        }));

        // Tell the server, so the restaurant's app shows the order (prices come from the server's menu, not the phone).
        if (source === 'menuz' && currentTable?.public_token) {
          const lines = newOrder.items.map((it) => ({ id: it.menu_item_id, qty: it.quantity }));
          const slug = currentRest.slug;
          const token = currentTable.public_token;
          import('../lib/serverSync').then((m) => m.sendOrderToServer(slug, token, lines, notes || state.customerNotes))
            .then((serverId) => { if (serverId) set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, server_id: serverId } : o)) })); });
        }

        return newOrder;
      },

      advanceOrderStatus: (orderId) => {
        set((state) => {
          const statusOrder: OrderStatus[] = ['received', 'preparing', 'ready', 'served'];
          return {
            orders: state.orders.map((o) => {
              if (o.id === orderId) {
                const currentIndex = statusOrder.indexOf(o.status);
                if (currentIndex < statusOrder.length - 1) {
                  return { ...o, status: statusOrder[currentIndex + 1] };
                }
              }
              return o;
            })
          };
        });
      },

      // Notifications
      addSystemNotification: (notification) => {
        const newNotif: SystemNotification = {
          ...notification,
          id: 'notif_' + Date.now(),
          timestamp: new Date().toISOString(),
          read: false
        };
        set((state) => ({
          notifications: [newNotif, ...state.notifications].slice(0, 100)
        }));
      },

      markNotificationRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n))
        }));
      },

      clearAllNotifications: () => set({ notifications: [] }),

      callWaiter: (restaurantId, tableId, tableLabel) => {
        const notification: SystemNotification = {
          id: 'notif_waiter_' + Date.now(),
          restaurant_id: restaurantId,
          table_id: tableId,
          table_label: tableLabel,
          type: 'waiter_call',
          message: `🔔 Waiter requested at ${tableLabel}`,
          timestamp: new Date().toISOString(),
          read: false,
        };
        set((state) => ({
          notifications: [notification, ...state.notifications].slice(0, 100)
        }));
      },

      resetToDefaults: () => {
        // Recover any custom user-added venues from vault so they are never destroyed by a catalog reset!
        const customVaultRests = getInitialPersistedRestaurants().filter(
          (r) => !SEED_RESTAURANTS.some((s) => s.id === r.id) && isValidRestaurantRecord(r)
        );
        const resetRestaurants = [...SEED_RESTAURANTS.filter(isValidRestaurantRecord), ...customVaultRests];
        const primaryRest = resetRestaurants[0] || BLANK_RESTAURANT;

        // Also recover any custom user-added tables, categories, and items
        const currentTables = getInitialPersistedTables();
        const currentCategories = getInitialPersistedCategories();
        const currentItems = getInitialPersistedMenuItems(resetRestaurants);

        set({
          restaurants: resetRestaurants,
          restaurant: primaryRest,
          currentRestaurantId: primaryRest?.id || BLANK_RESTAURANT.id,
          tables: currentTables,
          categories: currentCategories,
          menuItems: currentItems,
          orders: get().orders.length > 0 ? get().orders : SEED_ORDERS,
          reviews: get().reviews.length > 0 ? get().reviews : SEED_REVIEWS,
          challenges: SEED_CHALLENGES,
          redemptions: SEED_REDEMPTIONS,
          posConfigs: SEED_POS_CONFIGS,
          questionnaires: SEED_QUESTIONNAIRES,
          campaigns: SEED_CAMPAIGNS,
          notifications: [],
          cart: [],
          customerNotes: ''
        });
      }
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
        restaurants: state.restaurants,
        restaurant: state.restaurant,
        currentRestaurantId: state.currentRestaurantId,
        tables: state.tables,
        menuItems: state.menuItems,
        categories: state.categories,
        orders: state.orders,
        reviews: state.reviews,
        challenges: state.challenges,
        redemptions: state.redemptions,
        campaigns: state.campaigns,
        notifications: state.notifications
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Merge missing seeds AND any custom onboarded restaurants from localStorage, strictly rejecting any dish items
        const isRealRestaurant = (r: any) => isValidRestaurantRecord(r);

        const persistedAll = getInitialPersistedRestaurants().filter(isRealRestaurant);
        const currentMap = new Map<string, Restaurant>();
        for (const r of state.restaurants || []) {
          if (isRealRestaurant(r)) currentMap.set(r.id, normalizeRestaurantRecord(r));
        }
        for (const r of persistedAll) {
          if (isRealRestaurant(r) && !currentMap.has(r.id)) {
            currentMap.set(r.id, normalizeRestaurantRecord(r));
          }
        }
        state.restaurants = Array.from(currentMap.values());

        // Also ensure tables, categories, menuItems for these restaurants are merged
        const persistedTables = getInitialPersistedTables();
        const tablesMap = new Map<string, RestaurantTable>();
        for (const t of state.tables || []) if (t?.id) tablesMap.set(t.id, t);
        for (const t of persistedTables) if (t?.id && !tablesMap.has(t.id)) tablesMap.set(t.id, t);
        state.tables = Array.from(tablesMap.values());

        const persistedItems = getInitialPersistedMenuItems();
        const itemsMap = new Map<string, MenuItem>();
        for (const m of state.menuItems || []) if (m?.id) itemsMap.set(m.id, cleanDishItem(m));
        for (const m of persistedItems) if (m?.id && !itemsMap.has(m.id)) itemsMap.set(m.id, cleanDishItem(m));
        // Dishes added to the launch menus later reach diners who already have older saved copies.
        for (const m of SEED_MENU_ITEMS) if (m?.id && !itemsMap.has(m.id)) itemsMap.set(m.id, cleanDishItem(m));
        state.menuItems = Array.from(itemsMap.values());

        const persistedCats = getInitialPersistedCategories();
        const catsMap = new Map<string, MenuCategory>();
        for (const c of state.categories || []) if (c?.id) catsMap.set(c.id, c);
        for (const c of persistedCats) if (c?.id && !catsMap.has(c.id)) catsMap.set(c.id, c);
        for (const c of SEED_CATEGORIES) if (c?.id && !catsMap.has(c.id)) catsMap.set(c.id, c);
        state.categories = Array.from(catsMap.values());

        if (
          !state.restaurant ||
          isDishNameAsRestaurant(state.restaurant) ||
          !state.restaurants.some((r: Restaurant) => r.id === state.restaurant.id)
        ) {
          state.restaurant = state.restaurants.find((r) => isValidRestaurantRecord(r)) || BLANK_RESTAURANT;
          state.currentRestaurantId = state.restaurant?.id || '';
        }

        try {
          localStorage.setItem(DEDICATED_REST_KEY, JSON.stringify(state.restaurants));
          const onlyCustom = state.restaurants.filter(
            (r) => !SEED_RESTAURANTS.some((s) => s.id === r.id) && isValidRestaurantRecord(r)
          );
          localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(onlyCustom));
        } catch (e) {}
      }
    }
  )
);

// Automatically broadcast all state mutations to the cloud and other open sites
useRestaurantStore.subscribe((state) => {
  try {
    cloudSyncManager.publishState(state);
  } catch (e) {
    // ignore
  }
});
