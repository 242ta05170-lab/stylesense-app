import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase.ts';
import { handleFirestoreError, OperationType } from './firestoreError.ts';
import type {
  ClothingCategory,
  ChatMessage,
  NotificationPreferences,
  OutfitHistoryEntry,
  OutfitItemDetail,
  OutfitPlan,
  PackingDayPlan,
  PackingItem,
  PackingTrip,
  SavedOutfit,
  StylePreferences,
  UserProfile,
  WardrobeAnalytics,
  WardrobeItem,
} from '../types/stylesense.ts';

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function clampStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function makeDocId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`;
}

export async function ensureUserProfileAndDefaults(params: {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
}): Promise<UserProfile> {
  const { userId, email, fullName, avatarUrl } = params;
  const profilePath = `users/${userId}`;
  const profileRef = doc(db, 'users', userId);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        userId,
        email: clampStr(email, 254),
        fullName: clampStr(fullName || email.split('@')[0] || 'StyleSense Member', 100),
        location: '',
        bio: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (avatarUrl) payload.avatarUrl = clampStr(avatarUrl, 500);
      await setDoc(profileRef, payload);
    }

    const styleRef = doc(db, 'users', userId, 'stylePreferences', 'default');
    const styleSnap = await getDoc(styleRef);
    if (!styleSnap.exists()) {
      await setDoc(styleRef, {
        userId,
        preferredStyles: ['Minimal', 'Casual'],
        favoriteColors: ['Warm Ivory', 'Charcoal', 'Camel Beige'],
        dislikedColors: [],
        preferredOccasions: ['Office', 'Casual'],
        aesthetic: 'Quiet Luxury & Timeless Minimalism',
        fitPreferences: 'Tailored and relaxed layering',
        styleGoals: 'Maximize outfit combinations from existing garments',
        updatedAt: serverTimestamp(),
      });
    }

    const notifRef = doc(db, 'users', userId, 'notificationPreferences', 'default');
    const notifSnap = await getDoc(notifRef);
    if (!notifSnap.exists()) {
      await setDoc(notifRef, {
        userId,
        plannedOutfitReminders: true,
        travelPackingReminders: true,
        dailyOutfitSuggestions: true,
        weeklySummary: true,
        reminderTime: '08:00',
        updatedAt: serverTimestamp(),
      });
    }

    const updatedSnap = await getDoc(profileRef);
    const d = updatedSnap.data() ?? {};
    return {
      userId,
      email: String(d.email ?? email),
      fullName: String(d.fullName ?? fullName),
      avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
      location: String(d.location ?? ''),
      bio: String(d.bio ?? ''),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function updateUserProfile(
  userId: string,
  updates: { fullName: string; location: string; bio: string }
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      fullName: clampStr(updates.fullName, 100) || 'StyleSense Member',
      location: clampStr(updates.location, 120),
      bio: clampStr(updates.bio, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchWardrobeItems(userId: string): Promise<WardrobeItem[]> {
  const path = `users/${userId}/wardrobeItems`;
  try {
    const q = query(
      collection(db, 'users', userId, 'wardrobeItems'),
      where('userId', '==', userId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          name: String(data.name),
          category: String(data.category) as ClothingCategory,
          itemType: String(data.itemType ?? ''),
          color: String(data.color ?? 'Neutral'),
          colorHex: String(data.colorHex ?? '#6E5D53'),
          pattern: String(data.pattern ?? 'Solid'),
          season: String(data.season ?? 'All-Season'),
          occasion: String(data.occasion ?? 'Casual'),
          style: String(data.style ?? 'Minimal'),
          brand: String(data.brand ?? ''),
          notes: String(data.notes ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          wearCount: Number(data.wearCount ?? 0),
          lastWornAt: String(data.lastWornAt ?? ''),
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWardrobeItem(
  userId: string,
  input: Omit<WardrobeItem, 'id' | 'userId' | 'wearCount' | 'lastWornAt' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeDocId('item');
  const path = `users/${userId}/wardrobeItems/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'wardrobeItems', id), {
      userId,
      name: clampStr(input.name, 120),
      category: clampStr(input.category, 40),
      itemType: clampStr(input.itemType, 80),
      color: clampStr(input.color, 50),
      colorHex: clampStr(input.colorHex || '#6E5D53', 16),
      pattern: clampStr(input.pattern || 'Solid', 40),
      season: clampStr(input.season || 'All-Season', 40),
      occasion: clampStr(input.occasion || 'Casual', 40),
      style: clampStr(input.style || 'Minimal', 40),
      brand: clampStr(input.brand, 80),
      notes: clampStr(input.notes, 600),
      imageUrl: clampStr(input.imageUrl, 500),
      wearCount: 0,
      lastWornAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWardrobeItem(
  userId: string,
  itemId: string,
  input: Omit<WardrobeItem, 'id' | 'userId' | 'wearCount' | 'lastWornAt' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${userId}/wardrobeItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'wardrobeItems', itemId), {
      name: clampStr(input.name, 120),
      category: clampStr(input.category, 40),
      itemType: clampStr(input.itemType, 80),
      color: clampStr(input.color, 50),
      colorHex: clampStr(input.colorHex || '#6E5D53', 16),
      pattern: clampStr(input.pattern || 'Solid', 40),
      season: clampStr(input.season || 'All-Season', 40),
      occasion: clampStr(input.occasion || 'Casual', 40),
      style: clampStr(input.style || 'Minimal', 40),
      brand: clampStr(input.brand, 80),
      notes: clampStr(input.notes, 600),
      imageUrl: clampStr(input.imageUrl, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWardrobeItem(userId: string, itemId: string): Promise<void> {
  const path = `users/${userId}/wardrobeItems/${itemId}`;
  try {
    const linksSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'outfitItems'),
        where('userId', '==', userId),
        limit(500)
      )
    );
    const batch = writeBatch(db);
    for (const d of linksSnap.docs) {
      if (String(d.data().wardrobeItemId) === itemId) {
        batch.delete(d.ref);
      }
    }
    batch.delete(doc(db, 'users', userId, 'wardrobeItems', itemId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSavedOutfits(
  userId: string,
  wardrobe: WardrobeItem[]
): Promise<SavedOutfit[]> {
  const outfitsPath = `users/${userId}/savedOutfits`;
  const linksPath = `users/${userId}/outfitItems`;
  try {
    const [outfitsSnap, linksSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', userId, 'savedOutfits'),
          where('userId', '==', userId),
          limit(120)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', userId, 'outfitItems'),
          where('userId', '==', userId),
          limit(500)
        )
      ),
    ]);

    const itemById = new Map(wardrobe.map((w) => [w.id, w]));
    const linksByOutfit = new Map<string, OutfitItemDetail[]>();

    for (const linkDoc of linksSnap.docs) {
      const ld = linkDoc.data();
      const outfitId = String(ld.outfitId);
      const wardrobeItem = itemById.get(String(ld.wardrobeItemId));
      if (!wardrobeItem) continue;
      const arr = linksByOutfit.get(outfitId) ?? [];
      arr.push({ slot: String(ld.slot ?? 'item'), item: wardrobeItem });
      linksByOutfit.set(outfitId, arr);
    }

    return outfitsSnap.docs
      .map((d) => {
        const data = d.data();
        const rawItemIds = Array.isArray(data.itemIds) ? data.itemIds.map(String) : [];
        const linked = linksByOutfit.get(d.id) ?? [];
        const fallbackItems: OutfitItemDetail[] =
          linked.length > 0
            ? linked
            : rawItemIds
                .map((wid) => itemById.get(wid))
                .filter((x): x is WardrobeItem => Boolean(x))
                .map((item) => ({ slot: item.category.toLowerCase(), item }));

        return {
          id: d.id,
          userId: String(data.userId),
          title: String(data.title),
          occasion: String(data.occasion),
          weather: String(data.weather ?? 'Pleasant'),
          style: String(data.style ?? 'Minimal'),
          description: String(data.description ?? ''),
          whyItWorks: String(data.whyItWorks ?? ''),
          occasionSuitability: String(data.occasionSuitability ?? ''),
          colorHarmony: String(data.colorHarmony ?? ''),
          isFavorite: Boolean(data.isFavorite),
          source: String(data.source ?? 'ai'),
          itemIds: rawItemIds,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
          items: fallbackItems,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${outfitsPath} / ${linksPath}`);
  }
}

export async function createSavedOutfit(
  userId: string,
  payload: {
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
    selectedItems: { wardrobeItemId: string; slot: string }[];
  }
): Promise<string> {
  const outfitId = makeDocId('outfit');
  const path = `users/${userId}/savedOutfits/${outfitId}`;
  try {
    const batch = writeBatch(db);
    const itemsSliced = payload.selectedItems.slice(0, 10);
    const itemIds = itemsSliced.map((s) => s.wardrobeItemId);

    batch.set(doc(db, 'users', userId, 'savedOutfits', outfitId), {
      userId,
      title: clampStr(payload.title, 140),
      occasion: clampStr(payload.occasion, 40),
      weather: clampStr(payload.weather || 'Pleasant', 40),
      style: clampStr(payload.style || 'Minimal', 40),
      description: clampStr(payload.description, 1000),
      whyItWorks: clampStr(payload.whyItWorks, 1000),
      occasionSuitability: clampStr(payload.occasionSuitability, 600),
      colorHarmony: clampStr(payload.colorHarmony, 600),
      isFavorite: Boolean(payload.isFavorite),
      source: clampStr(payload.source || 'ai', 20),
      itemIds,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const entry of itemsSliced) {
      const linkId = makeDocId('oi');
      batch.set(doc(db, 'users', userId, 'outfitItems', linkId), {
        userId,
        outfitId,
        wardrobeItemId: entry.wardrobeItemId,
        slot: clampStr(entry.slot || 'item', 30),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return outfitId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleOutfitFavorite(
  userId: string,
  outfitId: string,
  isFavorite: boolean
): Promise<void> {
  const path = `users/${userId}/savedOutfits/${outfitId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'savedOutfits', outfitId), {
      isFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedOutfit(userId: string, outfitId: string): Promise<void> {
  const path = `users/${userId}/savedOutfits/${outfitId}`;
  try {
    const linksSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'outfitItems'),
        where('userId', '==', userId),
        limit(500)
      )
    );
    const batch = writeBatch(db);
    for (const d of linksSnap.docs) {
      if (String(d.data().outfitId) === outfitId) {
        batch.delete(d.ref);
      }
    }
    batch.delete(doc(db, 'users', userId, 'savedOutfits', outfitId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchOutfitPlans(
  userId: string,
  outfits: SavedOutfit[]
): Promise<OutfitPlan[]> {
  const path = `users/${userId}/outfitPlans`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', userId, 'outfitPlans'),
        where('userId', '==', userId),
        limit(120)
      )
    );
    const byId = new Map(outfits.map((o) => [o.id, o]));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const outfitId = String(data.outfitId);
        return {
          id: d.id,
          userId: String(data.userId),
          outfitId,
          planDate: String(data.planDate),
          notes: String(data.notes ?? ''),
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
          outfit: byId.get(outfitId) ?? null,
        };
      })
      .sort((a, b) => a.planDate.localeCompare(b.planDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOutfitPlan(
  userId: string,
  outfitId: string,
  planDate: string,
  notes: string
): Promise<string> {
  const planId = makeDocId('plan');
  const path = `users/${userId}/outfitPlans/${planId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'outfitPlans', planId), {
      userId,
      outfitId,
      planDate,
      notes: clampStr(notes, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return planId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOutfitPlan(
  userId: string,
  planId: string,
  updates: { outfitId: string; planDate: string; notes: string }
): Promise<void> {
  const path = `users/${userId}/outfitPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'outfitPlans', planId), {
      outfitId: updates.outfitId,
      planDate: updates.planDate,
      notes: clampStr(updates.notes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOutfitPlan(userId: string, planId: string): Promise<void> {
  const path = `users/${userId}/outfitPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'outfitPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchOutfitHistory(
  userId: string,
  outfits: SavedOutfit[],
  wardrobe: WardrobeItem[] = []
): Promise<OutfitHistoryEntry[]> {
  const path = `users/${userId}/outfitHistory`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', userId, 'outfitHistory'),
        where('userId', '==', userId),
        limit(120)
      )
    );
    const outfitById = new Map(outfits.map((o) => [o.id, o]));
    const itemById = new Map(wardrobe.map((w) => [w.id, w]));

    return snap.docs
      .map((d) => {
        const data = d.data();
        const outfitId = data.outfitId ? String(data.outfitId) : undefined;
        const outfit = outfitId ? outfitById.get(outfitId) ?? null : null;

        const rawIds = Array.isArray(data.itemIds)
          ? Array.from(new Set(data.itemIds.map(String)))
          : outfit
            ? Array.from(new Set(outfit.items.map((i) => i.item.id)))
            : [];

        const resolvedItems = rawIds
          .map((id) => itemById.get(id))
          .filter((x): x is WardrobeItem => Boolean(x));

        const fallbackItems =
          resolvedItems.length > 0
            ? resolvedItems
            : outfit
              ? outfit.items.map((i) => i.item)
              : [];

        const fallbackTitle =
          fallbackItems.length === 1
            ? fallbackItems[0].name
            : fallbackItems.length > 1
              ? `${fallbackItems[0].name} + ${fallbackItems.length - 1} more`
              : 'Logged Outfit';

        return {
          id: d.id,
          userId: String(data.userId),
          outfitId,
          title: data.title ? String(data.title) : outfit?.title || fallbackTitle,
          occasion: data.occasion ? String(data.occasion) : outfit?.occasion || 'Casual',
          itemIds: rawIds,
          wornDate: String(data.wornDate),
          notes: String(data.notes ?? ''),
          createdAt: toIso(data.createdAt),
          outfit,
          items: fallbackItems,
        };
      })
      .sort((a, b) => b.wornDate.localeCompare(a.wornDate) || b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function logOutfitWear(
  userId: string,
  payload: {
    items: WardrobeItem[];
    wornDate: string;
    title?: string;
    occasion?: string;
    notes?: string;
    outfitId?: string;
  }
): Promise<string> {
  const uniqueMap = new Map<string, WardrobeItem>();
  for (const item of payload.items) {
    if (item?.id && !uniqueMap.has(item.id)) {
      uniqueMap.set(item.id, item);
    }
  }
  const uniqueItems = Array.from(uniqueMap.values()).slice(0, 20);
  if (uniqueItems.length === 0) {
    throw new Error('Select at least one clothing item to log.');
  }

  const wornDate = /^\d{4}-\d{2}-\d{2}$/.test(payload.wornDate)
    ? payload.wornDate
    : new Date().toISOString().slice(0, 10);

  const defaultTitle =
    uniqueItems.length === 1
      ? uniqueItems[0].name
      : uniqueItems.length === 2
        ? `${uniqueItems[0].name} & ${uniqueItems[1].name}`
        : `${uniqueItems[0].name} + ${uniqueItems.length - 1} more`;

  const title = clampStr(payload.title || defaultTitle, 140) || defaultTitle.slice(0, 140);
  const occasion = clampStr(payload.occasion || 'Casual', 40) || 'Casual';

  const historyId = makeDocId('hist');
  const path = `users/${userId}/outfitHistory/${historyId}`;

  try {
    const batch = writeBatch(db);
    const docData: Record<string, unknown> = {
      userId,
      title,
      occasion,
      itemIds: uniqueItems.map((i) => i.id),
      wornDate,
      notes: clampStr(payload.notes, 400),
      createdAt: serverTimestamp(),
    };
    if (payload.outfitId) {
      docData.outfitId = payload.outfitId;
    }

    batch.set(doc(db, 'users', userId, 'outfitHistory', historyId), docData);

    for (const item of uniqueItems) {
      const itemRef = doc(db, 'users', userId, 'wardrobeItems', item.id);
      const nextLastWorn = item.lastWornAt && item.lastWornAt > wornDate ? item.lastWornAt : wornDate;
      batch.update(itemRef, {
        wearCount: increment(1),
        lastWornAt: nextLastWorn,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return historyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function logOutfitWorn(
  userId: string,
  outfit: SavedOutfit,
  wornDate: string,
  notes: string
): Promise<void> {
  await logOutfitWear(userId, {
    items: outfit.items.map((i) => i.item),
    wornDate,
    title: outfit.title,
    occasion: outfit.occasion,
    notes,
    outfitId: outfit.id,
  });
}

export async function fetchStylePreferences(userId: string): Promise<StylePreferences> {
  const path = `users/${userId}/stylePreferences/default`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'stylePreferences', 'default'));
    const data = snap.data() ?? {};
    return {
      userId,
      preferredStyles: Array.isArray(data.preferredStyles) ? data.preferredStyles.map(String) : ['Minimal', 'Casual'],
      favoriteColors: Array.isArray(data.favoriteColors) ? data.favoriteColors.map(String) : ['Warm Ivory', 'Charcoal'],
      dislikedColors: Array.isArray(data.dislikedColors) ? data.dislikedColors.map(String) : [],
      preferredOccasions: Array.isArray(data.preferredOccasions) ? data.preferredOccasions.map(String) : ['Office', 'Casual'],
      aesthetic: String(data.aesthetic ?? 'Quiet Luxury & Timeless Minimalism'),
      fitPreferences: String(data.fitPreferences ?? 'Tailored and relaxed layering'),
      styleGoals: String(data.styleGoals ?? 'Maximize outfit combinations from existing garments'),
      updatedAt: toIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStylePreferences(
  userId: string,
  prefs: Omit<StylePreferences, 'userId' | 'updatedAt'>
): Promise<void> {
  const path = `users/${userId}/stylePreferences/default`;
  try {
    await setDoc(doc(db, 'users', userId, 'stylePreferences', 'default'), {
      userId,
      preferredStyles: prefs.preferredStyles.slice(0, 15),
      favoriteColors: prefs.favoriteColors.slice(0, 20),
      dislikedColors: prefs.dislikedColors.slice(0, 20),
      preferredOccasions: prefs.preferredOccasions.slice(0, 15),
      aesthetic: clampStr(prefs.aesthetic, 200),
      fitPreferences: clampStr(prefs.fitPreferences, 200),
      styleGoals: clampStr(prefs.styleGoals, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPackingTrips(
  userId: string,
  wardrobe: WardrobeItem[]
): Promise<PackingTrip[]> {
  const path = `users/${userId}/packingTrips`;
  try {
    const tripsSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'packingTrips'),
        where('userId', '==', userId),
        limit(30)
      )
    );
    const imgByItem = new Map(wardrobe.map((w) => [w.id, w.imageUrl]));

    const trips: PackingTrip[] = [];
    for (const tripDoc of tripsSnap.docs) {
      const td = tripDoc.data();
      const itemsSnap = await getDocs(
        query(
          collection(db, 'users', userId, 'packingTrips', tripDoc.id, 'packingItems'),
          where('userId', '==', userId),
          limit(100)
        )
      );
      const items: PackingItem[] = itemsSnap.docs.map((it) => {
        const d = it.data();
        const wid = String(d.wardrobeItemId ?? '');
        return {
          id: it.id,
          userId: String(d.userId),
          tripId: tripDoc.id,
          wardrobeItemId: wid,
          itemName: String(d.itemName),
          category: String(d.category ?? 'Apparel'),
          isPacked: Boolean(d.isPacked),
          notes: String(d.notes ?? ''),
          createdAt: toIso(d.createdAt),
          updatedAt: toIso(d.updatedAt),
          imageUrl: wid ? imgByItem.get(wid) : undefined,
        };
      });

      trips.push({
        id: tripDoc.id,
        userId: String(td.userId),
        destination: String(td.destination),
        startDate: String(td.startDate),
        endDate: String(td.endDate),
        expectedWeather: String(td.expectedWeather),
        tripType: String(td.tripType),
        activities: String(td.activities ?? ''),
        dailyPlan: Array.isArray(td.dailyPlan) ? (td.dailyPlan as PackingDayPlan[]) : [],
        createdAt: toIso(td.createdAt),
        updatedAt: toIso(td.updatedAt),
        items,
      });
    }

    return trips.sort((a, b) => b.startDate.localeCompare(a.startDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPackingTrip(
  userId: string,
  payload: {
    destination: string;
    startDate: string;
    endDate: string;
    expectedWeather: string;
    tripType: string;
    activities: string;
    dailyPlan: PackingDayPlan[];
    checklist: {
      wardrobeItemId: string;
      itemName: string;
      category: string;
      notes: string;
    }[];
  }
): Promise<string> {
  const tripId = makeDocId('trip');
  const path = `users/${userId}/packingTrips/${tripId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', userId, 'packingTrips', tripId), {
      userId,
      destination: clampStr(payload.destination, 120),
      startDate: payload.startDate,
      endDate: payload.endDate,
      expectedWeather: clampStr(payload.expectedWeather, 40),
      tripType: clampStr(payload.tripType, 60),
      activities: clampStr(payload.activities, 400),
      dailyPlan: payload.dailyPlan.slice(0, 14),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const c of payload.checklist.slice(0, 60)) {
      const itemId = makeDocId('pack');
      batch.set(doc(db, 'users', userId, 'packingTrips', tripId, 'packingItems', itemId), {
        userId,
        tripId,
        wardrobeItemId: clampStr(c.wardrobeItemId, 128),
        itemName: clampStr(c.itemName, 140),
        category: clampStr(c.category || 'Apparel', 40),
        isPacked: false,
        notes: clampStr(c.notes, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return tripId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePackingItem(
  userId: string,
  tripId: string,
  itemId: string,
  isPacked: boolean
): Promise<void> {
  const path = `users/${userId}/packingTrips/${tripId}/packingItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'packingTrips', tripId, 'packingItems', itemId), {
      isPacked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePackingTrip(userId: string, tripId: string): Promise<void> {
  const path = `users/${userId}/packingTrips/${tripId}`;
  try {
    const itemsSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'packingTrips', tripId, 'packingItems'),
        where('userId', '==', userId),
        limit(100)
      )
    );
    const batch = writeBatch(db);
    for (const d of itemsSnap.docs) batch.delete(d.ref);
    batch.delete(doc(db, 'users', userId, 'packingTrips', tripId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchChatHistory(
  userId: string,
  sessionId: string,
  wardrobe: WardrobeItem[]
): Promise<ChatMessage[]> {
  const path = `users/${userId}/chatHistory`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', userId, 'chatHistory'),
        where('userId', '==', userId),
        limit(150)
      )
    );
    const itemById = new Map(wardrobe.map((w) => [w.id, w]));
    return snap.docs
      .filter((d) => String(d.data().sessionId) === sessionId)
      .map((d) => {
        const data = d.data();
        const refIds = Array.isArray(data.referencedItemIds)
          ? data.referencedItemIds.map(String)
          : [];
        return {
          id: d.id,
          userId: String(data.userId),
          sessionId: String(data.sessionId),
          role: data.role === 'user' ? 'user' : 'assistant',
          content: String(data.content),
          referencedItemIds: refIds,
          referencedItems: refIds
            .map((id) => itemById.get(id))
            .filter((x): x is WardrobeItem => Boolean(x)),
          createdAt: toIso(data.createdAt),
        } satisfies ChatMessage;
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(-80);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function appendChatMessage(
  userId: string,
  msg: { sessionId: string; role: 'user' | 'assistant'; content: string; referencedItemIds: string[] }
): Promise<string> {
  const msgId = makeDocId('msg');
  const path = `users/${userId}/chatHistory/${msgId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'chatHistory', msgId), {
      userId,
      sessionId: clampStr(msg.sessionId, 64),
      role: msg.role,
      content: clampStr(msg.content, 4000),
      referencedItemIds: msg.referencedItemIds.slice(0, 20),
      createdAt: serverTimestamp(),
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearChatSession(userId: string, sessionId: string): Promise<void> {
  const path = `users/${userId}/chatHistory`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', userId, 'chatHistory'),
        where('userId', '==', userId),
        limit(200)
      )
    );
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      if (String(d.data().sessionId) === sessionId) {
        batch.delete(d.ref);
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const path = `users/${userId}/notificationPreferences/default`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'notificationPreferences', 'default'));
    const d = snap.data() ?? {};
    return {
      userId,
      plannedOutfitReminders: d.plannedOutfitReminders !== false,
      travelPackingReminders: d.travelPackingReminders !== false,
      dailyOutfitSuggestions: d.dailyOutfitSuggestions !== false,
      weeklySummary: d.weeklySummary !== false,
      reminderTime: String(d.reminderTime ?? '08:00'),
      updatedAt: toIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveNotificationPreferences(
  userId: string,
  prefs: Omit<NotificationPreferences, 'userId' | 'updatedAt'>
): Promise<void> {
  const path = `users/${userId}/notificationPreferences/default`;
  try {
    await setDoc(doc(db, 'users', userId, 'notificationPreferences', 'default'), {
      userId,
      plannedOutfitReminders: Boolean(prefs.plannedOutfitReminders),
      travelPackingReminders: Boolean(prefs.travelPackingReminders),
      dailyOutfitSuggestions: Boolean(prefs.dailyOutfitSuggestions),
      weeklySummary: Boolean(prefs.weeklySummary),
      reminderTime: clampStr(prefs.reminderTime || '08:00', 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function computeWardrobeAnalytics(
  items: WardrobeItem[],
  outfits: SavedOutfit[],
  history: OutfitHistoryEntry[]
): WardrobeAnalytics {
  const totalItems = items.length;
  const wornItems = items.filter((i) => i.wearCount > 0).length;
  const utilizationPercent = totalItems > 0 ? Math.round((wornItems / totalItems) * 100) : 0;
  const totalWearsLogged = items.reduce((acc, it) => acc + it.wearCount, 0);

  const catMap = new Map<string, { count: number; totalWears: number }>();
  const colorMap = new Map<string, { colorHex: string; count: number }>();

  for (const item of items) {
    const prevCat = catMap.get(item.category) ?? { count: 0, totalWears: 0 };
    catMap.set(item.category, {
      count: prevCat.count + 1,
      totalWears: prevCat.totalWears + item.wearCount,
    });

    const colorKey = item.color.trim() || 'Neutral';
    const prevColor = colorMap.get(colorKey) ?? { colorHex: item.colorHex || '#6E5D53', count: 0 };
    colorMap.set(colorKey, {
      colorHex: prevColor.colorHex,
      count: prevColor.count + 1,
    });
  }

  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, stats]) => ({ category, ...stats }))
    .sort((a, b) => b.totalWears - a.totalWears || b.count - a.count);

  const colorBreakdown = Array.from(colorMap.entries())
    .map(([color, data]) => ({ color, ...data }))
    .sort((a, b) => b.count - a.count);

  const mostUsedItems = items
    .filter((i) => i.wearCount > 0)
    .sort((a, b) => b.wearCount - a.wearCount)
    .slice(0, 5);
  const leastUsedItems = [...items].sort((a, b) => a.wearCount - b.wearCount).slice(0, 5);

  const reuseSuggestions = leastUsedItems.map((item) => {
    const partner = items.find((other) => other.id !== item.id && other.category !== item.category);
    const suggestion = partner
      ? `Pair your ${item.color.toLowerCase()} ${item.name} with ${partner.name} for an upcoming ${item.occasion.toLowerCase()} outing.`
      : `Rotate your ${item.name} into this week's ${item.occasion.toLowerCase()} schedule.`;
    return { item, suggestion };
  });

  return {
    totalItems,
    totalSavedOutfits: outfits.length,
    totalWearsLogged,
    utilizationPercent,
    categoryBreakdown,
    colorBreakdown,
    mostUsedItems,
    leastUsedItems,
    favoriteOutfits: outfits.filter((o) => o.isFavorite),
    recentlyWornHistory: history.slice(0, 10),
    reuseSuggestions,
  };
}
