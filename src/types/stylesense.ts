export type ClothingCategory =
  | 'Tops'
  | 'T-shirts'
  | 'Shirts'
  | 'Bottoms'
  | 'Jeans'
  | 'Trousers'
  | 'Skirts'
  | 'Dresses'
  | 'Ethnic Wear'
  | 'Jackets'
  | 'Sweaters'
  | 'Footwear'
  | 'Accessories'
  | 'Bags';

export const CLOTHING_CATEGORIES: ClothingCategory[] = [
  'Tops',
  'T-shirts',
  'Shirts',
  'Bottoms',
  'Jeans',
  'Trousers',
  'Skirts',
  'Dresses',
  'Ethnic Wear',
  'Jackets',
  'Sweaters',
  'Footwear',
  'Accessories',
  'Bags',
];

export const OCCASIONS = [
  'Casual',
  'College',
  'Office',
  'Party',
  'Wedding',
  'Travel',
  'Formal',
  'Festive',
] as const;

export const WEATHER_OPTIONS = ['Pleasant', 'Hot', 'Cold', 'Rainy'] as const;

export const STYLE_OPTIONS = [
  'Minimal',
  'Casual',
  'Elegant',
  'Traditional',
  'Streetwear',
  'Formal',
] as const;

export const SEASON_OPTIONS = ['All-Season', 'Spring', 'Summer', 'Autumn', 'Winter', 'Monsoon'] as const;

export const PATTERN_OPTIONS = [
  'Solid',
  'Striped',
  'Plaid',
  'Floral',
  'Checkered',
  'Textured',
  'Printed',
  'Embroidered',
] as const;

export interface UserProfile {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  location?: string;
  bio?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WardrobeItem {
  id: string;
  userId: string;
  name: string;
  category: ClothingCategory;
  itemType: string;
  color: string;
  colorHex: string;
  pattern: string;
  season: string;
  occasion: string;
  style: string;
  brand: string;
  notes: string;
  imageUrl: string;
  wearCount: number;
  lastWornAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface OutfitItemLink {
  id: string;
  userId: string;
  outfitId: string;
  wardrobeItemId: string;
  slot: string;
  createdAt: string;
}

export interface OutfitItemDetail {
  slot: string;
  item: WardrobeItem;
}

export interface SavedOutfit {
  id: string;
  userId: string;
  title: string;
  occasion: string;
  weather: string;
  style: string;
  description: string;
  whyItWorks: string;
  occasionSuitability: string;
  colorHarmony: string;
  isFavorite: boolean;
  source: string;
  itemIds: string[];
  createdAt: string;
  updatedAt: string;
  items: OutfitItemDetail[];
}

export interface OutfitPlan {
  id: string;
  userId: string;
  outfitId: string;
  planDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  outfit: SavedOutfit | null;
}

export interface OutfitHistoryEntry {
  id: string;
  userId: string;
  outfitId?: string;
  title: string;
  occasion: string;
  itemIds: string[];
  wornDate: string;
  notes: string;
  createdAt: string;
  outfit: SavedOutfit | null;
  items: WardrobeItem[];
}

export interface StylePreferences {
  userId: string;
  preferredStyles: string[];
  favoriteColors: string[];
  dislikedColors: string[];
  preferredOccasions: string[];
  aesthetic: string;
  fitPreferences: string;
  styleGoals: string;
  updatedAt: string;
}

export interface PackingDayPlan {
  day: number;
  date: string;
  activity: string;
  outfitTitle: string;
  itemNames: string[];
  stylingNote: string;
}

export interface PackingItem {
  id: string;
  userId: string;
  tripId: string;
  wardrobeItemId: string;
  itemName: string;
  category: string;
  isPacked: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
  imageUrl?: string;
}

export interface PackingTrip {
  id: string;
  userId: string;
  destination: string;
  startDate: string;
  endDate: string;
  expectedWeather: string;
  tripType: string;
  activities: string;
  dailyPlan: PackingDayPlan[];
  createdAt: string;
  updatedAt: string;
  items: PackingItem[];
}

export interface ChatMessage {
  id: string;
  userId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  referencedItemIds: string[];
  referencedItems?: WardrobeItem[];
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  plannedOutfitReminders: boolean;
  travelPackingReminders: boolean;
  dailyOutfitSuggestions: boolean;
  weeklySummary: boolean;
  reminderTime: string;
  updatedAt: string;
}

export interface ActiveReminder {
  id: string;
  type: 'plan' | 'packing' | 'daily';
  title: string;
  detail: string;
  date: string;
}

export interface WeatherInfo {
  location: string;
  temperatureC: number;
  condition: string;
  weatherCategory: 'Hot' | 'Cold' | 'Rainy' | 'Pleasant';
  humidity: number;
  windKmh: number;
  isLive: boolean;
}

export interface ColorPaletteSuggestion {
  paletteType: 'Complementary' | 'Neutral' | 'Analogous' | 'Contrasting';
  colorName: string;
  hex: string;
  explanation: string;
  matchingItemIds: string[];
}

export interface WardrobeAnalytics {
  totalItems: number;
  totalSavedOutfits: number;
  totalWearsLogged: number;
  utilizationPercent: number;
  categoryBreakdown: { category: string; count: number; totalWears: number }[];
  colorBreakdown: { color: string; colorHex: string; count: number }[];
  mostUsedItems: WardrobeItem[];
  leastUsedItems: WardrobeItem[];
  favoriteOutfits: SavedOutfit[];
  recentlyWornHistory: OutfitHistoryEntry[];
  reuseSuggestions: { item: WardrobeItem; suggestion: string }[];
}

export type AppSection =
  | 'dashboard'
  | 'wardrobe'
  | 'generator'
  | 'chat'
  | 'color-matcher'
  | 'planner'
  | 'packing'
  | 'history'
  | 'analytics'
  | 'profile'
  | 'settings';
