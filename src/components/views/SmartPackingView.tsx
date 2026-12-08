import { useState, type FormEvent } from 'react';
import { CheckSquare, Compass, Loader2, Square, Trash2 } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import {
  createPackingTrip,
  deletePackingTrip,
  togglePackingItem,
} from '../../lib/firestoreService.ts';
import { WEATHER_OPTIONS } from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';

const TRIP_TYPES = ['Leisure', 'Business', 'City Break', 'Beach', 'Wedding', 'Adventure'];

export function SmartPackingView() {
  const { firebaseUser, wardrobe, packingTrips, aiConfigured, refreshTrips, showToast } =
    useStyleSense();

  const today = new Date().toISOString().slice(0, 10);
  const threeDaysLater = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(threeDaysLater);
  const [expectedWeather, setExpectedWeather] = useState('Pleasant');
  const [tripType, setTripType] = useState('City Break');
  const [activities, setActivities] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTripId, setSelectedTripId] = useState<string>('');

  const activeTrip =
    packingTrips.find((t) => t.id === selectedTripId) ?? packingTrips[0] ?? null;

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);

    if (!destination.trim()) {
      setErrorMsg('Please enter a travel destination.');
      return;
    }
    if (endDate < startDate) {
      setErrorMsg('Return date must be on or after the departure date.');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/packing-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: destination.trim(),
          startDate,
          endDate,
          expectedWeather,
          tripType,
          activities: activities.trim(),
          wardrobe,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate packing plan.');

      const tripId = await createPackingTrip(firebaseUser.uid, {
        destination: destination.trim(),
        startDate,
        endDate,
        expectedWeather,
        tripType,
        activities: activities.trim(),
        dailyPlan: data.dailyPlan,
        checklist: data.checklist,
      });

      await refreshTrips();
      setSelectedTripId(tripId);
      setDestination('');
      setActivities('');
      showToast('Smart packing capsule created!');
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleItem = async (tripId: string, itemId: string, current: boolean) => {
    if (!firebaseUser) return;
    try {
      await togglePackingItem(firebaseUser.uid, tripId, itemId, !current);
      await refreshTrips();
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    if (!firebaseUser) return;
    try {
      await deletePackingTrip(firebaseUser.uid, tripId);
      await refreshTrips();
      if (selectedTripId === tripId) setSelectedTripId('');
      showToast('Trip removed.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  const packedCount = activeTrip ? activeTrip.items.filter((i) => i.isPacked).length : 0;
  const totalCount = activeTrip ? activeTrip.items.length : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Trip Builder */}
      <div className="lg:col-span-4 space-y-5">
        <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
          <div>
            <p className="text-xs font-medium text-[#9E5E64]">Capsule Luggage Planner</p>
            <h2 className="font-display text-2xl font-semibold text-[#232120]">Smart Packing</h2>
            <p className="text-xs text-[#6E5D53] mt-1">
              Reuses items from your wardrobe across days to minimize luggage weight.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#B94A48]/30 bg-[#B94A48]/10 px-3.5 py-2.5 text-xs text-[#8C2F2D]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleGenerate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#6E5D53] mb-1">Destination *</label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Kyoto, Lisbon, Chicago..."
                required
                className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">Weather</label>
                <select
                  value={expectedWeather}
                  onChange={(e) => setExpectedWeather(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs"
                >
                  {WEATHER_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">Trip Type</label>
                <select
                  value={tripType}
                  onChange={(e) => setTripType(e.target.value)}
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs"
                >
                  {TRIP_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                Planned Activities
              </label>
              <textarea
                rows={2}
                value={activities}
                onChange={(e) => setActivities(e.target.value)}
                placeholder="Museum visits, client presentation, casual dinners..."
                className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={generating || !aiConfigured}
              className="w-full py-2.5 px-4 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-55 flex items-center justify-center gap-2"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Compass className="w-4 h-4" />
              )}
              {generating ? 'Building Capsule...' : 'Generate Packing Plan'}
            </button>
          </form>
        </div>

        {packingTrips.length > 0 && (
          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#232120]">Saved Trips</h3>
            <div className="space-y-2">
              {packingTrips.map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedTripId(trip.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    activeTrip?.id === trip.id
                      ? 'border-[#9E5E64] bg-[#FAF8F5]'
                      : 'border-[#E5DDD3] hover:bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#232120]">{trip.destination}</p>
                  <p className="text-[11px] font-mono text-[#8C7F77] mt-0.5">
                    {trip.startDate} → {trip.endDate} · {trip.expectedWeather}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Trip Itinerary & Checklist */}
      <div className="lg:col-span-8 space-y-6">
        {!activeTrip ? (
          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-10 text-center space-y-3">
            <img
              src="/src/assets/images/editorial_packing_capsule_1796670886245.jpg"
              alt="Minimalist capsule travel wardrobe"
              className="w-full max-h-60 object-cover rounded-xl mb-4"
              referrerPolicy="no-referrer"
            />
            <h3 className="font-display text-2xl font-semibold text-[#232120]">
              Plan your next trip effortlessly
            </h3>
            <p className="text-sm text-[#6E5D53] max-w-md mx-auto">
              Enter your destination and travel dates to receive a day-by-day outfit itinerary and an
              interactive packing checklist prioritizing clothes you already own.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DDD3] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#9E5E64]">
                    {activeTrip.tripType} · {activeTrip.expectedWeather}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#232120]">
                    {activeTrip.destination}
                  </h3>
                  <p className="text-xs font-mono text-[#6E5D53] mt-0.5">
                    {activeTrip.startDate} to {activeTrip.endDate}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs text-[#6E5D53]">Packed</p>
                    <p className="font-display text-xl font-semibold tabular-nums text-[#232120]">
                      {packedCount} / {totalCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteTrip(activeTrip.id)}
                    aria-label="Delete trip"
                    className="p-2 rounded-lg border border-[#E5DDD3] text-[#6E5D53] hover:text-[#8C2F2D] hover:bg-[#B94A48]/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Checklist */}
              <div>
                <h4 className="text-sm font-semibold text-[#232120] mb-3">
                  Interactive Packing Checklist
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeTrip.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleItem(activeTrip.id, item.id, item.isPacked)}
                      className={`text-left p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                        item.isPacked
                          ? 'border-[#3E7B5A]/40 bg-[#3E7B5A]/5'
                          : 'border-[#E5DDD3] bg-[#FAF8F5] hover:border-[#9E5E64]'
                      }`}
                    >
                      {item.isPacked ? (
                        <CheckSquare className="w-4 h-4 text-[#3E7B5A] shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#8C7F77] shrink-0" />
                      )}
                      {item.imageUrl && (
                        <div className="w-9 h-9 rounded-md overflow-hidden shrink-0">
                          <GarmentImage
                            src={item.imageUrl}
                            alt={item.itemName}
                            className="w-full h-full"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-medium truncate ${
                            item.isPacked ? 'line-through text-[#8C7F77]' : 'text-[#232120]'
                          }`}
                        >
                          {item.itemName}
                        </p>
                        <p className="text-[11px] text-[#8C7F77] truncate">
                          {item.category}
                          {item.wardrobeItemId ? ' · From wardrobe' : ''}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Daily Itinerary */}
            <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
              <h4 className="text-sm font-semibold text-[#232120]">Day-by-Day Outfit Plan</h4>
              <div className="space-y-3">
                {activeTrip.dailyPlan.map((day) => (
                  <div
                    key={day.day}
                    className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#9E5E64]">
                        Day {day.day} · {day.date} · {day.activity}
                      </p>
                      <span className="text-xs font-semibold text-[#232120]">{day.outfitTitle}</span>
                    </div>
                    <p className="text-xs text-[#232120]">
                      Items: {day.itemNames.join(' · ')}
                    </p>
                    <p className="text-xs text-[#6E5D53]">{day.stylingNote}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
