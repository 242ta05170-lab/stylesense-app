import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useStyleSense } from '../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../lib/firestoreError.ts';
import { logOutfitWear } from '../lib/firestoreService.ts';
import {
  CLOTHING_CATEGORIES,
  OCCASIONS,
  type AppSection,
  type WardrobeItem,
} from '../types/stylesense.ts';
import { GarmentImage } from './GarmentImage.tsx';

interface LogOutfitModalProps {
  open: boolean;
  onClose: () => void;
  initialSelectedIds?: string[];
  initialTitle?: string;
  initialOccasion?: string;
  onNavigate?: (section: AppSection) => void;
}

function getLocalTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function LogOutfitModal({
  open,
  onClose,
  initialSelectedIds,
  initialTitle,
  initialOccasion,
  onNavigate,
}: LogOutfitModalProps) {
  const {
    firebaseUser,
    wardrobe,
    outfitHistory,
    refreshWardrobeAndOutfits,
    showToast,
  } = useStyleSense();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [wornDate, setWornDate] = useState<string>(getLocalTodayIso);
  const [title, setTitle] = useState('');
  const [occasion, setOccasion] = useState('Casual');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const initialKey = (initialSelectedIds ?? []).join(',');

  useEffect(() => {
    if (!open) return;
    const validSet = new Set(wardrobe.map((w) => w.id));
    const dedupedInitial = Array.from(new Set(initialSelectedIds ?? [])).filter((id) =>
      validSet.has(id)
    );
    setSelectedIds(dedupedInitial);
    setWornDate(getLocalTodayIso());
    setTitle(initialTitle ?? '');
    setOccasion(initialOccasion || 'Casual');
    setNotes('');
    setSearch('');
    setCategoryFilter('All');
    setAllowDuplicate(false);
    setError(null);
    submittingRef.current = false;
  }, [open, initialKey, initialTitle, initialOccasion, wardrobe]);

  useEffect(() => {
    setAllowDuplicate(false);
  }, [wornDate, selectedIds]);

  const wardrobeById = useMemo(
    () => new Map(wardrobe.map((item) => [item.id, item])),
    [wardrobe]
  );

  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => wardrobeById.get(id))
        .filter((item): item is WardrobeItem => Boolean(item)),
    [selectedIds, wardrobeById]
  );

  const filteredWardrobe = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wardrobe.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.color} ${item.brand}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [wardrobe, search, categoryFilter]);

  const sameDateHistory = useMemo(
    () => outfitHistory.filter((entry) => entry.wornDate === wornDate),
    [outfitHistory, wornDate]
  );

  const alreadyWornIdsOnDate = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of sameDateHistory) {
      for (const id of entry.itemIds) {
        ids.add(id);
      }
    }
    return ids;
  }, [sameDateHistory]);

  const exactDuplicateOnDate = useMemo(() => {
    if (selectedIds.length === 0) return false;
    const targetKey = [...selectedIds].sort().join('|');
    return sameDateHistory.some((entry) => {
      const entryKey = Array.from(new Set(entry.itemIds)).sort().join('|');
      return entryKey === targetKey;
    });
  }, [sameDateHistory, selectedIds]);

  if (!open) return null;

  const toggleItem = (itemId: string) => {
    setError(null);
    setSelectedIds((prev) => {
      if (prev.includes(itemId)) {
        return prev.filter((id) => id !== itemId);
      }
      if (prev.length >= 20) {
        setError('You can include up to 20 clothing items per outfit log.');
        return prev;
      }
      return [...prev, itemId];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || submittingRef.current) return;

    if (selectedItems.length === 0) {
      setError('Select at least one clothing item from your wardrobe.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(wornDate)) {
      setError('Please select a valid date.');
      return;
    }
    if (exactDuplicateOnDate && !allowDuplicate) {
      setError(
        `These exact items are already logged for ${wornDate}. Adjust items, pick a different date, or confirm below.`
      );
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await logOutfitWear(firebaseUser.uid, {
        items: selectedItems,
        wornDate,
        title: title.trim() || undefined,
        occasion,
        notes: notes.trim(),
      });
      await refreshWardrobeAndOutfits();
      showToast(
        `Logged ${selectedItems.length} item${selectedItems.length === 1 ? '' : 's'} as worn on ${wornDate}.`
      );
      onClose();
    } catch (err) {
      setError(formatFriendlyError(err));
    } finally {
      setSaving(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#232120]/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-outfit-modal-title"
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 relative shadow-xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close log outfit modal"
          className="absolute right-5 top-5 p-1.5 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pr-8 mb-5">
          <p className="text-xs font-medium text-[#9E5E64] mb-1">Wear Tracking</p>
          <h3
            id="log-outfit-modal-title"
            className="font-display text-2xl font-semibold text-[#232120]"
          >
            Log Today&apos;s Outfit
          </h3>
          <p className="text-xs text-[#6E5D53] mt-1">
            Select the garments you wore and the date. Each selected piece&apos;s wear count increases
            by 1 and updates your history and analytics automatically.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#B94A48]/30 bg-[#B94A48]/10 px-4 py-3 text-xs text-[#8C2F2D]">
            {error}
          </div>
        )}

        {wardrobe.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D8CEC2] bg-[#FAF8F5] p-8 text-center space-y-3">
            <p className="font-display text-lg font-semibold text-[#232120]">
              No clothing items in your wardrobe yet
            </p>
            <p className="text-xs text-[#6E5D53] max-w-md mx-auto">
              Add your garments in My Wardrobe first so you can select them when logging what you wore.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#D8CEC2] text-xs font-medium text-[#6E5D53] hover:text-[#232120]"
              >
                Close
              </button>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('wardrobe');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Go to My Wardrobe
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Date, Title, Occasion */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="log-worn-date"
                  className="block text-xs font-medium text-[#6E5D53] mb-1"
                >
                  Date Worn *
                </label>
                <input
                  id="log-worn-date"
                  type="date"
                  value={wornDate}
                  onChange={(e) => setWornDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#232120] font-mono tabular-nums focus:outline-none focus:border-[#9E5E64]"
                />
              </div>

              <div>
                <label
                  htmlFor="log-outfit-occasion"
                  className="block text-xs font-medium text-[#6E5D53] mb-1"
                >
                  Occasion
                </label>
                <select
                  id="log-outfit-occasion"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                >
                  {OCCASIONS.map((occ) => (
                    <option key={occ} value={occ}>
                      {occ}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="log-outfit-title"
                  className="block text-xs font-medium text-[#6E5D53] mb-1"
                >
                  Outfit Title (optional)
                </label>
                <input
                  id="log-outfit-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Auto-named from selected pieces"
                  maxLength={140}
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                />
              </div>
            </div>

            {/* Selected Items Summary */}
            <div className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#232120] tabular-nums">
                  Selected Items ({selectedItems.length})
                </p>
                {selectedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-xs text-[#6E5D53] hover:text-[#232120]"
                  >
                    Clear Selection
                  </button>
                )}
              </div>

              {selectedItems.length === 0 ? (
                <p className="text-xs text-[#8C7F77]">
                  Tap one or more clothing items below to add them to this outfit log.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-[#9E5E64]/40 bg-white text-xs text-[#232120] hover:bg-[#F2EDE7]"
                    >
                      <div className="w-6 h-6 rounded overflow-hidden shrink-0">
                        <GarmentImage
                          src={item.imageUrl}
                          alt={item.name}
                          colorHex={item.colorHex}
                          className="w-full h-full"
                        />
                      </div>
                      <span className="max-w-[140px] truncate font-medium">{item.name}</span>
                      <X className="w-3 h-3 text-[#6E5D53]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Wardrobe Multi-Select Picker */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#8C7F77] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter your wardrobe by name, color, or brand..."
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] pl-8 pr-3 py-2 text-xs text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter garments by category"
                  className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs text-[#232120]"
                >
                  <option value="All">All Categories</option>
                  {CLOTHING_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {filteredWardrobe.length === 0 ? (
                <p className="text-xs text-[#6E5D53] py-6 text-center border border-dashed border-[#D8CEC2] rounded-xl">
                  No garments match your current search or category filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {filteredWardrobe.map((item) => {
                    const isSelected = selectedIds.includes(item.id);
                    const wornSameDay = alreadyWornIdsOnDate.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        aria-pressed={isSelected}
                        className={`text-left rounded-xl border p-2.5 flex items-center gap-3 transition-colors ${
                          isSelected
                            ? 'border-[#9E5E64] bg-[#9E5E64]/8'
                            : 'border-[#E5DDD3] bg-white hover:border-[#D8CEC2] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#E5DDD3] shrink-0 bg-[#F2EDE7]">
                          <GarmentImage
                            src={item.imageUrl}
                            alt={item.name}
                            colorHex={item.colorHex}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#232120] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-[#6E5D53] truncate">
                            {item.category} · {item.color}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[#8C7F77]">
                            {item.wearCount} wear{item.wearCount === 1 ? '' : 's'}
                            {wornSameDay ? ` · Logged ${wornDate}` : ''}
                          </p>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-[#9E5E64] bg-[#9E5E64] text-white'
                              : 'border-[#D8CEC2] bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label htmlFor="log-outfit-notes" className="block text-xs font-medium text-[#6E5D53] mb-1">
                Notes (optional)
              </label>
              <input
                id="log-outfit-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How it felt, styling tweak, or weather note..."
                maxLength={400}
                className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
              />
            </div>

            {exactDuplicateOnDate && (
              <div className="rounded-xl border border-[#D4A359]/50 bg-[#FDF8EF] p-3.5 space-y-2 text-xs text-[#704E1D]">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>
                    An identical outfit log with these exact items is already recorded for{' '}
                    <span className="font-mono">{wornDate}</span>. To avoid accidental duplicate
                    wear counts, choose a different date, adjust your selection, or confirm below.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                    className="rounded border-[#D4A359]"
                  />
                  Confirm logging these same items again on {wornDate}
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5DDD3]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#D8CEC2] text-sm font-medium text-[#6E5D53] hover:text-[#232120]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  selectedItems.length === 0 ||
                  (exactDuplicateOnDate && !allowDuplicate)
                }
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-50 whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CalendarCheck className="w-4 h-4" />
                )}
                {saving ? 'Saving Log...' : 'Save Outfit Log'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
