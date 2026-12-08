import { BarChart3, CalendarCheck, Plus, Recycle } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import type { AppSection } from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';

interface AnalyticsViewProps {
  onNavigate?: (section: AppSection) => void;
}

export function AnalyticsView({ onNavigate }: AnalyticsViewProps) {
  const { analytics } = useStyleSense();

  const maxCatCount = Math.max(1, ...analytics.categoryBreakdown.map((c) => c.count));
  const maxColorCount = Math.max(1, ...analytics.colorBreakdown.map((c) => c.count));

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Total Wardrobe Items</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-[#232120] mt-2">
            {analytics.totalItems}
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">Stored in your wardrobe</p>
        </div>
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Wardrobe Utilization</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-[#232120] mt-2">
            {analytics.utilizationPercent}%
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">Items worn at least once</p>
        </div>
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Favorite Outfits</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-[#232120] mt-2">
            {analytics.favoriteOutfits.length}
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">
            Of {analytics.totalSavedOutfits} saved outfit{analytics.totalSavedOutfits === 1 ? '' : 's'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Total Wears Logged</p>
          <p className="font-display text-3xl font-semibold tabular-nums text-[#232120] mt-2">
            {analytics.totalWearsLogged}
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">From your wear history</p>
        </div>
      </div>

      {analytics.totalItems === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-10 text-center space-y-3">
          <h3 className="font-display text-xl font-semibold text-[#232120]">
            Your wardrobe is empty (0 items)
          </h3>
          <p className="text-sm text-[#6E5D53] max-w-lg mx-auto">
            Analytics are calculated directly from the clothing items saved in your account. Add your own
            garments in My Wardrobe to view real category distribution, color balance, and closet
            utilization.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('wardrobe')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50]"
            >
              <Plus className="w-4 h-4" />
              Add Clothing to Wardrobe
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Category & Color Distribution Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#9E5E64]" />
                <h3 className="font-semibold text-base text-[#232120]">Category Distribution</h3>
              </div>
              <div className="space-y-3">
                {analytics.categoryBreakdown.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#232120]">{cat.category}</span>
                      <span className="font-mono tabular-nums text-[#6E5D53]">
                        {cat.count} item{cat.count === 1 ? '' : 's'} · {cat.totalWears} wear
                        {cat.totalWears === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F2EDE7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#9E5E64]"
                        style={{ width: `${Math.round((cat.count / maxCatCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
              <h3 className="font-semibold text-base text-[#232120]">Dominant Wardrobe Colors</h3>
              <div className="space-y-3">
                {analytics.colorBreakdown.slice(0, 8).map((c) => (
                  <div key={c.color} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-[#232120]">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: c.colorHex }}
                        />
                        {c.color}
                      </span>
                      <span className="font-mono tabular-nums text-[#6E5D53]">
                        {c.count} piece{c.count === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F2EDE7] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round((c.count / maxColorCount) * 100)}%`,
                          backgroundColor: c.colorHex || '#6E5D53',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Most vs Least Used + Reuse Suggestions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
              <h3 className="font-semibold text-base text-[#232120]">Most-Used vs. Least-Used Pieces</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-[#9E5E64] mb-2">Most Worn</p>
                  {analytics.mostUsedItems.length === 0 ? (
                    <p className="text-xs text-[#6E5D53] rounded-lg border border-dashed border-[#D8CEC2] bg-[#FAF8F5] p-3">
                      No wears logged yet. Mark an outfit as worn in Outfit History to track top pieces.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {analytics.mostUsedItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-lg border border-[#E5DDD3] bg-[#FAF8F5] flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="truncate font-medium text-[#232120]">{item.name}</span>
                          <span className="font-mono tabular-nums text-[#6E5D53] shrink-0">
                            {item.wearCount}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-[#6E5D53] mb-2">Least Worn</p>
                  <div className="space-y-2">
                    {analytics.leastUsedItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg border border-[#E5DDD3] bg-[#FAF8F5] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate font-medium text-[#232120]">{item.name}</span>
                        <span className="font-mono tabular-nums text-[#8C7F77] shrink-0">
                          {item.wearCount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Recycle className="w-4 h-4 text-[#9E5E64]" />
                <h3 className="font-semibold text-base text-[#232120]">
                  Suggestions to Reuse Under-Worn Clothes
                </h3>
              </div>
              <div className="space-y-3">
                {analytics.reuseSuggestions.map(({ item, suggestion }) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] flex items-center gap-3"
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0">
                      <GarmentImage
                        src={item.imageUrl}
                        alt={item.name}
                        colorHex={item.colorHex}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-[#232120]">{item.name}</p>
                      <p className="text-[#6E5D53] mt-0.5">{suggestion}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recently Worn Outfits */}
          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[#9E5E64]" />
              <h3 className="font-semibold text-base text-[#232120]">Recently Worn Outfits</h3>
            </div>
            {analytics.recentlyWornHistory.length === 0 ? (
              <p className="text-xs text-[#6E5D53]">
                No worn outfits logged yet. Mark a saved outfit as worn to record your wear log here.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {analytics.recentlyWornHistory.map((entry) => {
                  const displayItems =
                    entry.items.length > 0
                      ? entry.items
                      : entry.outfit?.items.map((i) => i.item) ?? [];
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-3.5 space-y-1"
                    >
                      <p className="text-[11px] font-mono tabular-nums text-[#9E5E64]">
                        {entry.wornDate} · {entry.occasion}
                      </p>
                      <p className="text-xs font-semibold text-[#232120] truncate">
                        {entry.title || entry.outfit?.title || 'Logged Outfit'}
                      </p>
                      {displayItems.length > 0 && (
                        <p className="text-[11px] text-[#6E5D53] truncate">
                          {displayItems.map((i) => i.name).join(' · ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
