import { useMemo, useState } from 'react';
import { CalendarCheck, Heart, Plus, Search, Trash2 } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import {
  deleteSavedOutfit,
  logOutfitWorn,
  toggleOutfitFavorite,
} from '../../lib/firestoreService.ts';
import { OCCASIONS, type SavedOutfit } from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';
import { LogOutfitModal } from '../LogOutfitModal.tsx';

export function HistoryView() {
  const {
    firebaseUser,
    savedOutfits,
    outfitHistory,
    refreshOutfitsAndPlans,
    showToast,
  } = useStyleSense();

  const [tab, setTab] = useState<'all' | 'favorites' | 'worn'>('all');
  const [search, setSearch] = useState('');
  const [occasionFilter, setOccasionFilter] = useState('All');
  const [logModalOpen, setLogModalOpen] = useState(false);

  const filteredOutfits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedOutfits.filter((o) => {
      if (tab === 'favorites' && !o.isFavorite) return false;
      if (occasionFilter !== 'All' && o.occasion !== occasionFilter) return false;
      if (q) {
        const hay = `${o.title} ${o.occasion} ${o.style} ${o.description} ${o.items
          .map((i) => i.item.name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [savedOutfits, tab, search, occasionFilter]);

  const handleToggleFav = async (outfit: SavedOutfit) => {
    if (!firebaseUser) return;
    try {
      await toggleOutfitFavorite(firebaseUser.uid, outfit.id, !outfit.isFavorite);
      await refreshOutfitsAndPlans();
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  const handleMarkWorn = async (outfit: SavedOutfit) => {
    if (!firebaseUser) return;
    const today = new Date().toISOString().slice(0, 10);
    try {
      await logOutfitWorn(firebaseUser.uid, outfit, today, '');
      await refreshOutfitsAndPlans();
      showToast(`Logged "${outfit.title}" as worn today (${today}).`);
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  const handleDelete = async (outfit: SavedOutfit) => {
    if (!firebaseUser) return;
    try {
      await deleteSavedOutfit(firebaseUser.uid, outfit.id);
      await refreshOutfitsAndPlans();
      showToast(`Deleted "${outfit.title}".`);
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E5DDD3] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-lg bg-[#F2EDE7]">
            {[
              { id: 'all', label: `Saved Outfits (${savedOutfits.length})` },
              {
                id: 'favorites',
                label: `Favorites (${savedOutfits.filter((o) => o.isFavorite).length})`,
              },
              { id: 'worn', label: `Wear History (${outfitHistory.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'all' | 'favorites' | 'worn')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === t.id ? 'bg-white text-[#232120] shadow-xs' : 'text-[#6E5D53]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tab !== 'worn' && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8C7F77] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search outfits..."
                    className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <select
                  value={occasionFilter}
                  onChange={(e) => setOccasionFilter(e.target.value)}
                  aria-label="Filter saved outfits by occasion"
                  className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-1.5 text-xs"
                >
                  <option value="All">All Occasions</option>
                  {OCCASIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </>
            )}
            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Today&apos;s Outfit
            </button>
          </div>
        </div>
      </div>

      {tab === 'worn' ? (
        outfitHistory.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center space-y-3">
            <p className="text-sm text-[#6E5D53]">
              No worn outfits logged yet. Click &ldquo;Log Today&apos;s Outfit&rdquo; to select clothing items
              from your wardrobe, or mark a saved outfit as worn.
            </p>
            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9E5E64] text-white text-xs font-medium hover:bg-[#844B50]"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              Log Today&apos;s Outfit
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {outfitHistory.map((entry) => {
              const displayItems =
                entry.items.length > 0
                  ? entry.items
                  : entry.outfit?.items.map((i) => i.item) ?? [];
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[#E5DDD3] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-mono tabular-nums text-[#9E5E64]">
                      Worn on {entry.wornDate} · {entry.occasion}
                    </p>
                    <h3 className="font-semibold text-base text-[#232120]">
                      {entry.title || entry.outfit?.title || 'Logged Outfit'}
                    </h3>
                    {displayItems.length > 0 && (
                      <p className="text-xs text-[#6E5D53]">
                        {displayItems.map((i) => i.name).join(' · ')}
                      </p>
                    )}
                    {entry.notes && (
                      <p className="text-xs text-[#8C7F77]">{entry.notes}</p>
                    )}
                  </div>
                  {displayItems.length > 0 && (
                    <div className="flex -space-x-2 shrink-0">
                      {displayItems.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="w-11 h-11 rounded-lg overflow-hidden border border-white shadow-xs"
                        >
                          <GarmentImage
                            src={item.imageUrl}
                            alt={item.name}
                            colorHex={item.colorHex}
                            className="w-full h-full"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : filteredOutfits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center text-sm text-[#6E5D53]">
          {tab === 'favorites'
            ? 'No favorite outfits marked yet.'
            : 'No saved outfits match your filters yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredOutfits.map((outfit) => (
            <div
              key={outfit.id}
              className="rounded-2xl border border-[#E5DDD3] bg-white p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#9E5E64] font-medium">
                      {outfit.occasion} · {outfit.weather} · {outfit.style}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#232120]">
                      {outfit.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleFav(outfit)}
                      aria-label="Toggle favorite"
                      className={`p-2 rounded-lg border ${
                        outfit.isFavorite
                          ? 'border-[#9E5E64]/40 bg-[#9E5E64]/10 text-[#9E5E64]'
                          : 'border-[#E5DDD3] text-[#6E5D53] hover:text-[#232120]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${outfit.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(outfit)}
                      aria-label="Delete outfit"
                      className="p-2 rounded-lg border border-[#E5DDD3] text-[#6E5D53] hover:text-[#8C2F2D]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-[#6E5D53] leading-relaxed">{outfit.description}</p>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {outfit.items.map(({ slot, item }) => (
                    <div
                      key={`${slot}-${item.id}`}
                      className="rounded-lg border border-[#E5DDD3] bg-[#FAF8F5] overflow-hidden"
                    >
                      <GarmentImage
                        src={item.imageUrl}
                        alt={item.name}
                        colorHex={item.colorHex}
                        className="w-full h-20"
                      />
                      <p className="p-1.5 text-[11px] font-medium text-[#232120] truncate">
                        {item.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5DDD3] flex items-center justify-between">
                <span className="text-[11px] font-mono text-[#8C7F77]">
                  Saved {outfit.createdAt.slice(0, 10)}
                </span>
                <button
                  type="button"
                  onClick={() => handleMarkWorn(outfit)}
                  disabled={outfit.items.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] disabled:opacity-50"
                >
                  <CalendarCheck className="w-3.5 h-3.5" />
                  Mark as Worn Today
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <LogOutfitModal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
      />
    </div>
  );
}
