import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CloudRain,
  Clock,
  MapPin,
  Plus,
  Shirt,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import type { AppSection } from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';
import { LogOutfitModal } from '../LogOutfitModal.tsx';

interface DashboardViewProps {
  onNavigate: (section: AppSection) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const {
    profile,
    wardrobe,
    savedOutfits,
    outfitPlans,
    outfitHistory,
    stylePreferences,
    analytics,
    weather,
    manualWeather,
    weatherLoading,
    weatherError,
    fetchLiveWeather,
    setManualWeather,
    aiConfigured,
    showToast,
  } = useStyleSense();

  const [cityInput, setCityInput] = useState(profile?.location || '');
  const [tipLoading, setTipLoading] = useState(false);
  const [dailyTip, setDailyTip] = useState<{ headline: string; tip: string } | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todaysPlan = outfitPlans.find((p) => p.planDate === todayIso) ?? null;

  const upcomingWeekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const plan = outfitPlans.find((p) => p.planDate === iso) ?? null;
    return { iso, label, plan };
  });

  const handleGenerateTip = async () => {
    setTipLoading(true);
    try {
      const wxLabel = weather ? `${weather.temperatureC}°C, ${weather.condition}` : manualWeather;
      const res = await fetch('/api/ai/daily-tip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wardrobe,
          preferences: stylePreferences,
          weatherSummary: wxLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate daily tip.');
      setDailyTip(data as { headline: string; tip: string });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate tip.', 'error');
    } finally {
      setTipLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#9E5E64] mb-1">Personal Style Studio</p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#232120]">
            Welcome back, {profile?.fullName || 'Stylist'}
          </h2>
          <p className="text-sm text-[#6E5D53] mt-1.5 max-w-2xl">
            Manage your wardrobe pieces, compose weather-aware outfits from clothes you own, and track
            your weekly dressing plan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#232120] text-[#FAF8F5] text-sm font-medium hover:bg-[#3A3533] transition-colors whitespace-nowrap"
          >
            <CalendarCheck className="w-4 h-4" />
            Log Today&apos;s Outfit
          </button>
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            Generate AI Outfit
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wardrobe')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] text-[#232120] text-sm font-medium hover:bg-[#F2EDE7] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Garment
          </button>
        </div>
      </section>

      {wardrobe.length === 0 && (
        <section className="rounded-2xl border border-dashed border-[#D8CEC2] bg-[#F2EDE7]/70 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-base text-[#232120]">
              Your digital wardrobe has 0 items
            </h3>
            <p className="text-sm text-[#6E5D53] mt-1">
              Upload photos from your gallery or take a photo with your camera in My Wardrobe to catalog your
              own garments and unlock AI outfit recommendations.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('wardrobe')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Your First Garment
            </button>
          </div>
        </section>
      )}

      {/* KPI Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Wardrobe Items</p>
          <p className="font-display text-3xl font-semibold text-[#232120] tabular-nums mt-2">
            {analytics.totalItems}
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">Cataloged pieces</p>
        </div>
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Saved Outfits</p>
          <p className="font-display text-3xl font-semibold text-[#232120] tabular-nums mt-2">
            {analytics.totalSavedOutfits}
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">
            {analytics.favoriteOutfits.length} marked favorite
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Closet Utilization</p>
          <p className="font-display text-3xl font-semibold text-[#232120] tabular-nums mt-2">
            {analytics.utilizationPercent}%
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">Items worn at least once</p>
        </div>
        <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
          <p className="text-xs text-[#6E5D53]">Total Wears Logged</p>
          <p className="font-display text-3xl font-semibold text-[#232120] tabular-nums mt-2">
            {analytics.totalWearsLogged}
          </p>
          <p className="text-xs text-[#8C7F77] mt-1">Across outfit history</p>
        </div>
      </section>

      {/* Today's Outfit + Weather + Tip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-[#E5DDD3] bg-white p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#9E5E64]">Today · {todayIso}</p>
              <h3 className="font-display text-xl font-semibold text-[#232120] mt-0.5">
                {todaysPlan?.outfit ? todaysPlan.outfit.title : "Today's Outfit Suggestion"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-medium text-[#6E5D53] hover:text-[#232120] inline-flex items-center gap-1 whitespace-nowrap"
            >
              Open Planner
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todaysPlan?.outfit ? (
            <div className="space-y-4">
              <p className="text-sm text-[#6E5D53]">{todaysPlan.outfit.description}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {todaysPlan.outfit.items.slice(0, 4).map(({ slot, item }) => (
                  <div key={`${slot}-${item.id}`} className="rounded-xl border border-[#E5DDD3] overflow-hidden bg-[#FAF8F5]">
                    <GarmentImage
                      src={item.imageUrl}
                      alt={item.name}
                      colorHex={item.colorHex}
                      className="w-full h-24"
                    />
                    <div className="p-2">
                      <p className="text-[11px] text-[#8C7F77] capitalize">{slot}</p>
                      <p className="text-xs font-medium text-[#232120] truncate">{item.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : savedOutfits.length > 0 ? (
            <div className="space-y-4">
              <p className="text-sm text-[#6E5D53]">
                No outfit is locked into today&apos;s calendar yet. Here is your most recent saved look (
                {savedOutfits[0].occasion} · {savedOutfits[0].weather}):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {savedOutfits[0].items.slice(0, 4).map(({ slot, item }) => (
                  <div key={`${slot}-${item.id}`} className="rounded-xl border border-[#E5DDD3] overflow-hidden bg-[#FAF8F5]">
                    <GarmentImage
                      src={item.imageUrl}
                      alt={item.name}
                      colorHex={item.colorHex}
                      className="w-full h-24"
                    />
                    <div className="p-2">
                      <p className="text-[11px] text-[#8C7F77] capitalize">{slot}</p>
                      <p className="text-xs font-medium text-[#232120] truncate">{item.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D8CEC2] bg-[#FAF8F5] p-6 text-center">
              <p className="text-sm text-[#6E5D53] mb-3">
                Generate your first AI outfit from your wardrobe to see a daily styling suggestion here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Open AI Outfit Generator
              </button>
            </div>
          )}
        </div>

        {/* Weather & Personalized Tip */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base text-[#232120]">Weather-Aware Dressing</h3>
              {manualWeather === 'Rainy' ? (
                <CloudRain className="w-4 h-4 text-[#9E5E64]" />
              ) : (
                <Sun className="w-4 h-4 text-[#9E5E64]" />
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchLiveWeather(cityInput);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <MapPin className="w-3.5 h-3.5 text-[#8C7F77] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="Enter city for live weather"
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] pl-8 pr-3 py-2 text-xs text-[#232120] focus:outline-none focus:border-[#9E5E64]"
                />
              </div>
              <button
                type="submit"
                disabled={weatherLoading || !cityInput.trim()}
                className="px-3.5 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] disabled:opacity-50 whitespace-nowrap"
              >
                {weatherLoading ? 'Checking...' : 'Check'}
              </button>
            </form>

            {weather && (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5DDD3] p-3.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#232120]">{weather.location}</p>
                  <p className="text-[#6E5D53] mt-0.5">
                    {weather.condition} · Humidity {weather.humidity}% · Wind {weather.windKmh} km/h
                  </p>
                </div>
                <span className="font-display text-2xl font-semibold text-[#232120] tabular-nums">
                  {weather.temperatureC}°C
                </span>
              </div>
            )}

            {weatherError && <p className="text-xs text-[#8C2F2D]">{weatherError}</p>}

            <div>
              <p className="text-[11px] text-[#8C7F77] mb-2">Manual Weather Override</p>
              <div className="grid grid-cols-4 gap-1.5">
                {(['Pleasant', 'Hot', 'Cold', 'Rainy'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setManualWeather(w)}
                    className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                      manualWeather === w
                        ? 'bg-[#232120] text-white'
                        : 'bg-[#F2EDE7] text-[#6E5D53] hover:text-[#232120]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-base text-[#232120]">Personalized Fashion Tip</h3>
              <button
                type="button"
                onClick={handleGenerateTip}
                disabled={tipLoading || !aiConfigured}
                className="text-xs font-medium text-[#9E5E64] hover:underline disabled:opacity-50"
              >
                {tipLoading ? 'Thinking...' : dailyTip ? 'Refresh Tip' : 'Get AI Tip'}
              </button>
            </div>
            {dailyTip ? (
              <div className="text-xs space-y-1">
                <p className="font-semibold text-[#232120]">{dailyTip.headline}</p>
                <p className="text-[#6E5D53] leading-relaxed">{dailyTip.tip}</p>
              </div>
            ) : (
              <p className="text-xs text-[#6E5D53] leading-relaxed">
                Click &ldquo;Get AI Tip&rdquo; to receive styling guidance calibrated to your{' '}
                {stylePreferences?.aesthetic || 'personal style'} and {manualWeather.toLowerCase()} weather.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Recently Added & Most Used */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-base text-[#232120]">Recently Added Clothing</h3>
            <button
              type="button"
              onClick={() => onNavigate('wardrobe')}
              className="text-xs font-medium text-[#6E5D53] hover:text-[#232120]"
            >
              View All
            </button>
          </div>
          {wardrobe.length === 0 ? (
            <p className="text-xs text-[#6E5D53] py-4">No garments added yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {wardrobe.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate('wardrobe')}
                  className="text-left rounded-xl border border-[#E5DDD3] overflow-hidden bg-[#FAF8F5] hover:border-[#9E5E64] transition-colors"
                >
                  <GarmentImage
                    src={item.imageUrl}
                    alt={item.name}
                    colorHex={item.colorHex}
                    className="w-full h-24"
                  />
                  <div className="p-2.5">
                    <p className="text-xs font-medium text-[#232120] truncate">{item.name}</p>
                    <p className="text-[11px] text-[#8C7F77] truncate">
                      {item.category} · {item.color}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-base text-[#232120]">Most-Used Garments</h3>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-[#6E5D53] hover:text-[#232120]"
            >
              Analytics
            </button>
          </div>
          {analytics.mostUsedItems.length === 0 ? (
            <p className="text-xs text-[#6E5D53] py-4">Log outfits as worn to track most-used items.</p>
          ) : (
            <div className="divide-y divide-[#E5DDD3]">
              {analytics.mostUsedItems.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#E5DDD3] shrink-0">
                      <GarmentImage
                        src={item.imageUrl}
                        alt={item.name}
                        colorHex={item.colorHex}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#232120] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#8C7F77]">
                        {item.category} · {item.color}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#6E5D53] shrink-0">
                    {item.wearCount} wears
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Outfit Logs */}
      <section className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#9E5E64]" />
            <h3 className="font-semibold text-base text-[#232120]">Recent Outfit Logs</h3>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
              className="text-xs font-medium text-[#232120] hover:text-[#9E5E64]"
            >
              + Log Outfit
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#9E5E64] hover:underline"
            >
              View Outfit History
            </button>
          </div>
        </div>

        {outfitHistory.length === 0 ? (
          <p className="text-xs text-[#6E5D53] py-2">
            No worn outfits logged yet. Click &ldquo;Log Today&apos;s Outfit&rdquo; above to record
            today&apos;s look and track garment wear counts.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {outfitHistory.slice(0, 4).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onNavigate('history')}
                className="text-left rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-3.5 hover:border-[#9E5E64] transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono tabular-nums text-[#9E5E64]">{entry.wornDate}</span>
                  <span className="text-[#8C7F77]">{entry.occasion}</span>
                </div>
                <p className="text-xs font-semibold text-[#232120] truncate">{entry.title}</p>
                {entry.items.length > 0 && (
                  <div className="flex -space-x-2">
                    {entry.items.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="w-8 h-8 rounded-md overflow-hidden border border-white shadow-xs"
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
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Weekly Planner Preview */}
      <section className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#9E5E64]" />
            <h3 className="font-semibold text-base text-[#232120]">7-Day Outfit Planner Preview</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="text-xs font-medium text-[#9E5E64] hover:underline"
          >
            Manage Calendar
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {upcomingWeekDates.map((day) => (
            <button
              key={day.iso}
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-left rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-3 hover:border-[#9E5E64] transition-colors flex flex-col justify-between min-h-[112px]"
            >
              <span className="text-[11px] font-mono text-[#6E5D53]">{day.label}</span>
              {day.plan?.outfit ? (
                <div className="mt-2">
                  <p className="text-xs font-semibold text-[#232120] line-clamp-2">
                    {day.plan.outfit.title}
                  </p>
                  <p className="text-[11px] text-[#8C7F77] mt-0.5">{day.plan.outfit.occasion}</p>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-1 text-[11px] text-[#8C7F77]">
                  <Shirt className="w-3 h-3" />
                  <span>Unassigned</span>
                </div>
              )}
            </button>
          ))}
        </div>
      </section>

      <LogOutfitModal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        onNavigate={onNavigate}
      />
    </div>
  );
}
