import { useMemo, useState } from 'react';
import { Bookmark, Check, Heart, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import { createSavedOutfit } from '../../lib/firestoreService.ts';
import {
  OCCASIONS,
  STYLE_OPTIONS,
  WEATHER_OPTIONS,
  type AppSection,
  type WardrobeItem,
} from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';

interface GeneratedOutfit {
  title: string;
  description: string;
  whyItWorks: string;
  occasionSuitability: string;
  colorCoordination: string;
  selectedItems: { wardrobeItemId: string; slot: string }[];
}

export function OutfitGeneratorView({ onNavigate }: { onNavigate: (s: AppSection) => void }) {
  const {
    firebaseUser,
    wardrobe,
    stylePreferences,
    manualWeather,
    aiConfigured,
    refreshOutfitsAndPlans,
    showToast,
  } = useStyleSense();

  const [occasion, setOccasion] = useState<string>('Office');
  const [weather, setWeather] = useState<string>(manualWeather);
  const [style, setStyle] = useState<string>(stylePreferences?.preferredStyles[0] || 'Minimal');
  const [preferredColors, setPreferredColors] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedOutfit | null>(null);
  const [previousTitles, setPreviousTitles] = useState<string[]>([]);

  const itemMap = useMemo(() => new Map(wardrobe.map((w) => [w.id, w])), [wardrobe]);

  const handleGenerate = async (isRegenerate = false) => {
    setErrorMsg(null);
    setSavedId(null);
    if (wardrobe.length < 2) {
      setErrorMsg('Please add at least 2 clothing items in My Wardrobe before generating an outfit.');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-outfit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wardrobe,
          preferences: stylePreferences,
          occasion,
          weather,
          style,
          preferredColors: preferredColors.trim(),
          excludeOutfitTitles: isRegenerate ? previousTitles : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate outfit recommendation.');
      }
      const generated = data as GeneratedOutfit;
      setResult(generated);
      setPreviousTitles((prev) => [...prev.slice(-4), generated.title]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Outfit generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (asFavorite: boolean) => {
    if (!firebaseUser || !result) return;
    setSaving(true);
    try {
      const id = await createSavedOutfit(firebaseUser.uid, {
        title: result.title,
        occasion,
        weather,
        style,
        description: result.description,
        whyItWorks: result.whyItWorks,
        occasionSuitability: result.occasionSuitability,
        colorHarmony: result.colorCoordination,
        isFavorite: asFavorite,
        source: 'ai',
        selectedItems: result.selectedItems,
      });
      setSavedId(id);
      await refreshOutfitsAndPlans();
      showToast(asFavorite ? 'Outfit saved to Favorites!' : 'Outfit saved to your collection.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const composedItems = useMemo(() => {
    if (!result) return [];
    return result.selectedItems
      .map((s) => ({ slot: s.slot, item: itemMap.get(s.wardrobeItemId) }))
      .filter((x): x is { slot: string; item: WardrobeItem } => Boolean(x.item));
  }, [result, itemMap]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Controls Panel */}
      <div className="lg:col-span-4 rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-5">
        <div>
          <p className="text-xs font-medium text-[#9E5E64] mb-1">Wardrobe-Grounded Styling</p>
          <h2 className="font-display text-2xl font-semibold text-[#232120]">AI Outfit Generator</h2>
          <p className="text-xs text-[#6E5D53] mt-1">
            Recommendations exclusively combine garments inside your own wardrobe ({wardrobe.length} items).
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-2">Occasion</label>
          <div className="grid grid-cols-2 gap-1.5">
            {OCCASIONS.map((occ) => (
              <button
                key={occ}
                type="button"
                onClick={() => setOccasion(occ)}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors text-left ${
                  occasion === occ
                    ? 'bg-[#232120] text-[#FAF8F5]'
                    : 'bg-[#FAF8F5] border border-[#E5DDD3] text-[#6E5D53] hover:text-[#232120]'
                }`}
              >
                {occ}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-2">Weather</label>
          <div className="grid grid-cols-4 gap-1.5">
            {WEATHER_OPTIONS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWeather(w)}
                className={`py-2 rounded-lg text-xs font-medium transition-colors ${
                  weather === w
                    ? 'bg-[#232120] text-[#FAF8F5]'
                    : 'bg-[#FAF8F5] border border-[#E5DDD3] text-[#6E5D53] hover:text-[#232120]'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-2">Preferred Style</label>
          <div className="grid grid-cols-2 gap-1.5">
            {STYLE_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStyle(st)}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors text-left ${
                  style === st
                    ? 'bg-[#232120] text-[#FAF8F5]'
                    : 'bg-[#FAF8F5] border border-[#E5DDD3] text-[#6E5D53] hover:text-[#232120]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
            Preferred Colors (optional)
          </label>
          <input
            type="text"
            value={preferredColors}
            onChange={(e) => setPreferredColors(e.target.value)}
            placeholder="e.g., Warm ivory, camel, charcoal"
            className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-xs text-[#232120]"
          />
        </div>

        <button
          type="button"
          onClick={() => handleGenerate(false)}
          disabled={generating || !aiConfigured}
          className="w-full py-3 px-4 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-55 transition-colors flex items-center justify-center gap-2"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {generating ? 'Composing Outfit...' : 'Generate Outfit'}
        </button>

        {!aiConfigured && (
          <p className="text-xs text-[#8C2F2D]">
            Gemini AI key missing. Configure GEMINI_API_KEY in Settings &gt; Secrets.
          </p>
        )}
      </div>

      {/* Composition Result */}
      <div className="lg:col-span-8 space-y-5">
        {errorMsg && (
          <div className="rounded-xl border border-[#B94A48]/30 bg-[#B94A48]/10 px-5 py-4 text-sm text-[#8C2F2D] flex items-center justify-between gap-4">
            <span>{errorMsg}</span>
            {wardrobe.length < 2 && (
              <button
                type="button"
                onClick={() => onNavigate('wardrobe')}
                className="px-3.5 py-1.5 rounded-lg bg-[#232120] text-white text-xs font-medium whitespace-nowrap"
              >
                Go to Wardrobe
              </button>
            )}
          </div>
        )}

        {!result ? (
          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F2EDE7] text-[#9E5E64] flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#232120]">
              Ready to compose your look
            </h3>
            <p className="text-sm text-[#6E5D53] max-w-md mx-auto leading-relaxed">
              Select your occasion, weather, and preferred style on the left. StyleSense AI will analyze
              every piece you own and assemble a compatible outfit with styling rationale.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E5DDD3] pb-5">
              <div>
                <p className="text-xs text-[#9E5E64] font-medium mb-1">
                  {occasion} · {weather} · {style}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#232120]">
                  {result.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleGenerate(true)}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] text-xs font-medium text-[#232120] hover:bg-[#F2EDE7]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={saving || Boolean(savedId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] disabled:opacity-60"
                >
                  {savedId ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                  {savedId ? 'Saved' : 'Save Outfit'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={saving || Boolean(savedId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9E5E64] text-white text-xs font-medium hover:bg-[#844B50] disabled:opacity-60"
                >
                  <Heart className="w-3.5 h-3.5" />
                  Favorite
                </button>
              </div>
            </div>

            {/* Visual Composition Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {composedItems.map(({ slot, item }) => (
                <div
                  key={`${slot}-${item.id}`}
                  className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] overflow-hidden flex flex-col"
                >
                  <GarmentImage
                    src={item.imageUrl}
                    alt={item.name}
                    colorHex={item.colorHex}
                    className="w-full h-48"
                  />
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-[#9E5E64] uppercase tracking-wider">
                      {slot}
                    </p>
                    <p className="font-semibold text-sm text-[#232120] mt-0.5 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#6E5D53] mt-0.5">
                      {item.category} · {item.color}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Styling Rationale */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[#E5DDD3]">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[#232120]">Outfit Overview</h4>
                <p className="text-sm text-[#6E5D53] leading-relaxed">{result.description}</p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[#232120]">Why This Combination Works</h4>
                <p className="text-sm text-[#6E5D53] leading-relaxed">{result.whyItWorks}</p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[#232120]">Occasion &amp; Weather Fit</h4>
                <p className="text-sm text-[#6E5D53] leading-relaxed">{result.occasionSuitability}</p>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-[#232120]">Color Coordination</h4>
                <p className="text-sm text-[#6E5D53] leading-relaxed">{result.colorCoordination}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
