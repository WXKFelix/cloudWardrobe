import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { outfitWeather, type Forecast, type WeatherCity } from './weather';
import { deviceStorage } from './deviceStorage';
import {
  ClothingItem,
  categoryLabels,
  Order,
  UserType,
} from '@/constants/mockData';

export interface AppSettings {
  notifyOutfit: boolean;
  notifyPromo: boolean;
  notifyOrder: boolean;
  darkMode: boolean;
  privacyShare: boolean;
}

interface AppState {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  username: string;
  avatarUri: string | null;
  userType: UserType | null;
  cloudQuota: number;
  membershipLevel: 'free' | 'standard' | 'premium';
  points: number;
  orders: Order[];
  settings: AppSettings;
  clothing: ClothingItem[];
  outfitDays: string[];
  todayOutfitIndex: number;
  weatherCity: WeatherCity['name'] | null;
  setWeatherCity: (city: WeatherCity['name'] | null) => void;
  profiles: Record<string, ProfileData>;
  setUserType: (type: UserType) => void;
  updateClothing: (id: string, patch: Partial<Pick<ClothingItem, 'name' | 'status'>>) => void;
  removeClothing: (id: string) => void;
  login: (username: string) => void;
  register: (username: string, userType: UserType) => void;
  logout: () => void;
  completeOnboarding: () => void;
  refreshOutfit: (forecast?: Forecast) => void;
  confirmOutfit: (forecast?: Forecast) => void;
  addClothing: (item: Omit<ClothingItem, 'id' | 'wearCount' | 'lastWornAt' | 'status'>) => void;
  redeemQuota: () => boolean;
  pointHistory: { change: number; reason: string; date: string }[];
  updateSettings: (patch: Partial<AppSettings>) => void;
  cancelOrder: (orderId: string) => void;
  setAvatar: (uri: string | null) => void;
}

type ProfileData = Pick<AppState, 'hasCompletedOnboarding' | 'avatarUri' | 'userType' | 'cloudQuota'
  | 'membershipLevel' | 'points' | 'pointHistory' | 'orders' | 'settings' | 'clothing' | 'outfitDays' | 'weatherCity'>;

function emptyProfile(): ProfileData {
  return {
    hasCompletedOnboarding: false,
    avatarUri: null,
    userType: null,
    cloudQuota: 50,
    membershipLevel: 'free',
    points: 0,
    pointHistory: [],
    orders: [],
    settings: {
      notifyOutfit: true,
      notifyPromo: true,
      notifyOrder: true,
      darkMode: false,
      privacyShare: false,
    },
    clothing: [],
    outfitDays: [],
    weatherCity: null,
  };
}

function profileData(state: AppState): ProfileData {
  const { hasCompletedOnboarding, avatarUri, userType, cloudQuota, membershipLevel,
    points, pointHistory, orders, settings, clothing, outfitDays, weatherCity } = state;
  return { hasCompletedOnboarding, avatarUri, userType, cloudQuota, membershipLevel,
    points, pointHistory, orders, settings, clothing, outfitDays, weatherCity };
}

function saveCurrentProfile(state: AppState) {
  return state.isAuthenticated
    ? { ...state.profiles, [state.username]: profileData(state) }
    : state.profiles;
}

export const useAppStore = create<AppState>()(persist((set, get) => ({
  ...emptyProfile(),
  isAuthenticated: false,
  username: '',
  profiles: {},
  todayOutfitIndex: 0,

  login: (username) =>
    set((state) => {
      const profiles = saveCurrentProfile(state);
      const existing = Object.hasOwn(profiles, username) ? profiles[username] : undefined;
      const { [username]: _loaded, ...otherProfiles } = profiles;
      return {
        ...emptyProfile(),
        ...(existing ?? { hasCompletedOnboarding: true, userType: 'worker' }),
        profiles: otherProfiles,
        isAuthenticated: true,
        username,
        todayOutfitIndex: 0,
      };
    }),

  register: (username, userType) =>
    set((state) => {
      const profiles = saveCurrentProfile(state);
      const existing = Object.hasOwn(profiles, username) ? profiles[username] : undefined;
      const { [username]: _loaded, ...otherProfiles } = profiles;
      return {
        ...emptyProfile(),
        ...(existing ?? { userType }),
        profiles: otherProfiles,
        isAuthenticated: true,
        username,
        todayOutfitIndex: 0,
      };
    }),

  logout: () =>
    set((state) => ({
      ...emptyProfile(),
      profiles: saveCurrentProfile(state),
      isAuthenticated: false,
      username: '',
      todayOutfitIndex: 0,
    })),

  setUserType: (userType) => set({ userType }),

  updateClothing: (id, patch) =>
    set((state) => ({
      clothing: state.clothing.map((item) => item.id === id ? { ...item, ...patch } : item),
      todayOutfitIndex: 0,
    })),

  removeClothing: (id) =>
    set((state) => ({
      clothing: state.clothing.filter((item) => item.id !== id),
      todayOutfitIndex: 0,
    })),


  redeemQuota: () => {
    const { points, cloudQuota, pointHistory } = get();
    if (points < 200) return false;
    set({
      points: points - 200,
      cloudQuota: cloudQuota + 10,
      pointHistory: [{ change: -200, reason: '兑换 10 件衣橱容量', date: localDateKey(new Date()) }, ...pointHistory],
    });
    return true;
  },

  updateSettings: (patch) =>
    set((state) => ({ settings: { ...state.settings, ...patch } })),

  cancelOrder: (orderId) =>
    set((state) => ({
      orders: state.orders.map((o) =>
        o.id === orderId && (o.status === 'pending' || o.status === 'processing')
          ? { ...o, status: 'cancelled' as const }
          : o
      ),
    })),

  setAvatar: (uri) => set({ avatarUri: uri }),

  completeOnboarding: () => set({ hasCompletedOnboarding: true }),

  setWeatherCity: (weatherCity) => set({ weatherCity, todayOutfitIndex: 0 }),

  refreshOutfit: (forecast) => {
    const { clothing, todayOutfitIndex } = get();
    const { count } = getOutfitRecommendation(clothing, todayOutfitIndex, forecast);
    if (count < 2) return;
    set({
      todayOutfitIndex: (todayOutfitIndex + 1) % count,
    });
  },

  confirmOutfit: (forecast) => {
    const today = localDateKey(new Date());
    const { clothing, todayOutfitIndex, outfitDays } = get();
    const { items } = getOutfitRecommendation(clothing, todayOutfitIndex, forecast);
    if (!items.length || outfitDays.includes(today)) return;
    const wornIds = new Set(items.map((item) => item.id));
    set((state) => ({
      outfitDays: [...state.outfitDays, today],
      points: state.points + 10,
      pointHistory: [{ change: 10, reason: '每日穿搭打卡', date: today }, ...state.pointHistory],
      clothing: state.clothing.map((item) =>
        wornIds.has(item.id)
          ? { ...item, wearCount: item.wearCount + 1, lastWornAt: today }
          : item
      ),
    }));
  },

  addClothing: (item) =>
    set((state) => {
      if (state.clothing.length >= state.cloudQuota) return state;
      const newItem: ClothingItem = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        wearCount: 0,
        lastWornAt: null,
        status: 'normal',
      };
      return {
        clothing: [newItem, ...state.clothing],
        todayOutfitIndex: 0,
      };
    }),
}), {
  name: 'cloud-wardrobe-device-v1',
  skipHydration: true,
  storage: createJSONStorage(() => deviceStorage),
  partialize: (state) => ({
    ...profileData(state),
    isAuthenticated: state.isAuthenticated,
    username: state.username,
    profiles: state.profiles,
  }),
}));

export function getOutfitRecommendation(clothing: ClothingItem[], index: number, forecast?: Forecast) {
  const available = clothing.filter((item) => item.status === 'normal');
  const weather = forecast ? outfitWeather(forecast) : undefined;
  const tops = available.filter((item) => item.category === 'top');
  const outerwear = available.filter((item) => item.category === 'outerwear');
  const seasonal = (items: ClothingItem[]) => {
    if (!weather || (!weather.hot && !weather.cold)) return items;
    const matches = items.filter(({ season, name }) => weather.hot
      ? !/冬|羽绒|棉服|保暖|加绒/.test(`${season} ${name}`)
      : !/夏|短裤|短裙|短袖|凉鞋|拖鞋/.test(`${season} ${name}`));
    return matches.length ? matches : items;
  };
  const shoes = seasonal(available.filter((item) => item.category === 'shoes'));
  const rainShoes = weather?.rain ? shoes.filter(({ name }) => /雨靴|雨鞋|防水/.test(name)) : [];
  const slots = [
    weather && tops.length ? seasonal(tops) : seasonal(available.filter((item) =>
      item.category === 'top' || item.category === 'outerwear')),
    seasonal(available.filter((item) => item.category === 'bottom')),
    rainShoes.length ? rainShoes : shoes,
    weather?.layer && tops.length ? seasonal(outerwear) : [],
  ].filter((slot) => slot.length > 0);
  const count = slots.length ? slots.reduce((total, slot) => total * slot.length, 1) : 0;
  let combination = index;
  const items = slots.map((slot) => {
    const item = slot[combination % slot.length];
    combination = Math.floor(combination / slot.length);
    return item;
  });
  return { items, count };
}

export function localDateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
}

export function daysSinceWorn(lastWornAt: string | null, today = new Date()) {
  if (!lastWornAt) return -1;
  return Math.max(0, (Date.parse(localDateKey(today)) - Date.parse(lastWornAt)) / 86_400_000);
}

export function getWardrobeOverview(clothing: ClothingItem[], outfitDays: string[] = [], today = new Date()) {
  const monday = new Date(today);
  monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
  const weekStart = localDateKey(monday);
  const todayKey = localDateKey(today);
  return {
    total: clothing.length,
    weeklyOutfits: outfitDays.filter((day) => day >= weekStart && day <= todayKey).length,
    categories: Object.entries(categoryLabels).map(([key, label]) => ({
      key, label, count: clothing.filter((item) => item.category === key).length,
    })),
  };
}
