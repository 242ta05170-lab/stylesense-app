import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase.ts';
import { formatFriendlyError } from '../lib/firestoreError.ts';
import {
  computeWardrobeAnalytics,
  ensureUserProfileAndDefaults,
  fetchChatHistory,
  fetchNotificationPreferences,
  fetchOutfitHistory,
  fetchOutfitPlans,
  fetchPackingTrips,
  fetchSavedOutfits,
  fetchStylePreferences,
  fetchWardrobeItems,
} from '../lib/firestoreService.ts';
import type {
  ActiveReminder,
  ChatMessage,
  NotificationPreferences,
  OutfitHistoryEntry,
  OutfitPlan,
  PackingTrip,
  SavedOutfit,
  StylePreferences,
  UserProfile,
  WardrobeAnalytics,
  WardrobeItem,
  WeatherInfo,
} from '../types/stylesense.ts';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StyleSenseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  dataLoading: boolean;
  dataError: string | null;
  wardrobe: WardrobeItem[];
  savedOutfits: SavedOutfit[];
  outfitPlans: OutfitPlan[];
  outfitHistory: OutfitHistoryEntry[];
  stylePreferences: StylePreferences | null;
  packingTrips: PackingTrip[];
  chatMessages: ChatMessage[];
  notificationPrefs: NotificationPreferences | null;
  analytics: WardrobeAnalytics;
  activeReminders: ActiveReminder[];
  aiConfigured: boolean;
  weather: WeatherInfo | null;
  manualWeather: 'Pleasant' | 'Hot' | 'Cold' | 'Rainy';
  weatherLoading: boolean;
  weatherError: string | null;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshWardrobeAndOutfits: () => Promise<void>;
  refreshOutfitsAndPlans: () => Promise<void>;
  refreshTrips: () => Promise<void>;
  refreshChat: () => Promise<void>;
  refreshPreferences: () => Promise<void>;
  fetchLiveWeather: (city: string) => Promise<void>;
  setManualWeather: (w: 'Pleasant' | 'Hot' | 'Cold' | 'Rainy') => void;
}

const StyleSenseContext = createContext<StyleSenseContextValue | null>(null);

export function StyleSenseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [outfitPlans, setOutfitPlans] = useState<OutfitPlan[]>([]);
  const [outfitHistory, setOutfitHistory] = useState<OutfitHistoryEntry[]>([]);
  const [stylePreferences, setStylePreferences] = useState<StylePreferences | null>(null);
  const [packingTrips, setPackingTrips] = useState<PackingTrip[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences | null>(null);

  const [aiConfigured, setAiConfigured] = useState(true);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [manualWeather, setManualWeather] = useState<'Pleasant' | 'Hot' | 'Cold' | 'Rainy'>('Pleasant');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setAiConfigured(Boolean(d.configured)))
      .catch(() => setAiConfigured(false));
  }, []);

  const fetchLiveWeather = useCallback(async (city: string) => {
    const clean = city.trim();
    if (!clean) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const res = await fetch(`/api/weather?city=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Weather lookup unavailable');
      }
      const wx = data as WeatherInfo;
      setWeather(wx);
      setManualWeather(wx.weatherCategory);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Weather service unavailable');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  const loadUserData = useCallback(
    async (user: User) => {
      setDataLoading(true);
      setDataError(null);
      try {
        const prof = await ensureUserProfileAndDefaults({
          userId: user.uid,
          email: user.email ?? '',
          fullName: user.displayName || user.email?.split('@')[0] || 'StyleSense Member',
          avatarUrl: user.photoURL,
        });
        setProfile(prof);

        const [items, stylePref, notifPref] = await Promise.all([
          fetchWardrobeItems(user.uid),
          fetchStylePreferences(user.uid),
          fetchNotificationPreferences(user.uid),
        ]);
        setWardrobe(items);
        setStylePreferences(stylePref);
        setNotificationPrefs(notifPref);

        const outfits = await fetchSavedOutfits(user.uid, items);
        setSavedOutfits(outfits);

        const [plans, history, trips, chat] = await Promise.all([
          fetchOutfitPlans(user.uid, outfits),
          fetchOutfitHistory(user.uid, outfits, items),
          fetchPackingTrips(user.uid, items),
          fetchChatHistory(user.uid, 'default', items),
        ]);
        setOutfitPlans(plans);
        setOutfitHistory(history);
        setPackingTrips(trips);
        setChatMessages(chat);

        if (prof.location) {
          fetchLiveWeather(prof.location);
        }
      } catch (err) {
        setDataError(formatFriendlyError(err, 'Unable to load your wardrobe from Firestore.'));
      } finally {
        setDataLoading(false);
      }
    },
    [fetchLiveWeather]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        loadUserData(user);
      } else {
        setProfile(null);
        setWardrobe([]);
        setSavedOutfits([]);
        setOutfitPlans([]);
        setOutfitHistory([]);
        setStylePreferences(null);
        setPackingTrips([]);
        setChatMessages([]);
        setNotificationPrefs(null);
      }
    });
    return unsub;
  }, [loadUserData]);

  const refreshAll = useCallback(async () => {
    if (!firebaseUser) return;
    await loadUserData(firebaseUser);
  }, [firebaseUser, loadUserData]);

  const refreshWardrobeAndOutfits = useCallback(async () => {
    if (!firebaseUser) return;
    const items = await fetchWardrobeItems(firebaseUser.uid);
    setWardrobe(items);
    const outfits = await fetchSavedOutfits(firebaseUser.uid, items);
    setSavedOutfits(outfits);
    const [plans, history, trips] = await Promise.all([
      fetchOutfitPlans(firebaseUser.uid, outfits),
      fetchOutfitHistory(firebaseUser.uid, outfits, items),
      fetchPackingTrips(firebaseUser.uid, items),
    ]);
    setOutfitPlans(plans);
    setOutfitHistory(history);
    setPackingTrips(trips);
  }, [firebaseUser]);

  const refreshOutfitsAndPlans = useCallback(async () => {
    if (!firebaseUser) return;
    const items = await fetchWardrobeItems(firebaseUser.uid);
    setWardrobe(items);
    const outfits = await fetchSavedOutfits(firebaseUser.uid, items);
    setSavedOutfits(outfits);
    const [plans, history] = await Promise.all([
      fetchOutfitPlans(firebaseUser.uid, outfits),
      fetchOutfitHistory(firebaseUser.uid, outfits, items),
    ]);
    setOutfitPlans(plans);
    setOutfitHistory(history);
  }, [firebaseUser]);

  const refreshTrips = useCallback(async () => {
    if (!firebaseUser) return;
    const trips = await fetchPackingTrips(firebaseUser.uid, wardrobe);
    setPackingTrips(trips);
  }, [firebaseUser, wardrobe]);

  const refreshChat = useCallback(async () => {
    if (!firebaseUser) return;
    const msgs = await fetchChatHistory(firebaseUser.uid, 'default', wardrobe);
    setChatMessages(msgs);
  }, [firebaseUser, wardrobe]);

  const refreshPreferences = useCallback(async () => {
    if (!firebaseUser) return;
    const [prof, sp, np] = await Promise.all([
      ensureUserProfileAndDefaults({
        userId: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        fullName: firebaseUser.displayName || 'StyleSense Member',
      }),
      fetchStylePreferences(firebaseUser.uid),
      fetchNotificationPreferences(firebaseUser.uid),
    ]);
    setProfile(prof);
    setStylePreferences(sp);
    setNotificationPrefs(np);
  }, [firebaseUser]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      await ensureUserProfileAndDefaults({
        userId: cred.user.uid,
        email: cred.user.email ?? email.trim(),
        fullName: fullName.trim(),
      });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // non-fatal if email verification rate-limited
      }
      await loadUserData(cred.user);
    },
    [loadUserData]
  );

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const analytics = useMemo(
    () => computeWardrobeAnalytics(wardrobe, savedOutfits, outfitHistory),
    [wardrobe, savedOutfits, outfitHistory]
  );

  const activeReminders = useMemo<ActiveReminder[]>(() => {
    if (!notificationPrefs) return [];
    const list: ActiveReminder[] = [];
    const today = new Date().toISOString().slice(0, 10);

    if (notificationPrefs.plannedOutfitReminders) {
      for (const p of outfitPlans.filter((x) => x.planDate >= today).slice(0, 3)) {
        list.push({
          id: `plan-${p.id}`,
          type: 'plan',
          title: `Planned Outfit · ${p.planDate}`,
          detail: p.outfit ? p.outfit.title : 'Scheduled outfit ready',
          date: p.planDate,
        });
      }
    }
    if (notificationPrefs.travelPackingReminders) {
      for (const t of packingTrips.filter((x) => x.endDate >= today).slice(0, 2)) {
        const remaining = t.items.filter((i) => !i.isPacked).length;
        if (remaining > 0) {
          list.push({
            id: `trip-${t.id}`,
            type: 'packing',
            title: `Trip to ${t.destination}`,
            detail: `${remaining} item${remaining === 1 ? '' : 's'} left to pack`,
            date: t.startDate,
          });
        }
      }
    }
    if (notificationPrefs.dailyOutfitSuggestions && wardrobe.length > 0) {
      const todayPlan = outfitPlans.find((p) => p.planDate === today);
      if (!todayPlan) {
        list.push({
          id: 'daily-reminder',
          type: 'daily',
          title: 'Daily Outfit Reminder',
          detail: `No outfit planned for today yet (reminder set for ${notificationPrefs.reminderTime}).`,
          date: today,
        });
      }
    }
    return list;
  }, [notificationPrefs, outfitPlans, packingTrips, wardrobe.length]);

  return (
    <StyleSenseContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        dataLoading,
        dataError,
        wardrobe,
        savedOutfits,
        outfitPlans,
        outfitHistory,
        stylePreferences,
        packingTrips,
        chatMessages,
        notificationPrefs,
        analytics,
        activeReminders,
        aiConfigured,
        weather,
        manualWeather,
        weatherLoading,
        weatherError,
        toast,
        showToast,
        clearToast,
        signInWithEmail,
        registerWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        resendVerification,
        logout,
        refreshAll,
        refreshWardrobeAndOutfits,
        refreshOutfitsAndPlans,
        refreshTrips,
        refreshChat,
        refreshPreferences,
        fetchLiveWeather,
        setManualWeather,
      }}
    >
      {children}
    </StyleSenseContext.Provider>
  );
}

export function useStyleSense() {
  const ctx = useContext(StyleSenseContext);
  if (!ctx) throw new Error('useStyleSense must be used inside StyleSenseProvider');
  return ctx;
}
