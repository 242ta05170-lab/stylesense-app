import { useEffect, useMemo, useState } from 'react';
import { Loader2, Palette } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import type { ColorPaletteSuggestion, WardrobeItem } from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';

export function ColorMatcherView({ initialItemId }: { initialItemId?: string | null }) {
  const { wardrobe, aiConfigured } = useStyleSense();
  const [selectedId, setSelectedId] = useState<string>(initialItemId || wardrobe[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<{
    summary: string;
    palettes: ColorPaletteSuggestion[];
  } | null>(null);

  useEffect(() => {
    if (initialItemId) {
      setSelectedId(initialItemId);
    } else if (!selectedId && wardrobe.length > 0) {
      setSelectedId(wardrobe[0].id);
    }
  }, [initialItemId, selectedId, wardrobe]);

  const itemById = useMemo(() => new Map(wardrobe.map((w) => [w.id, w])), [wardrobe]);
  const selectedItem = itemById.get(selectedId) ?? null;

  const handleAnalyze = async (target: WardrobeItem) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/color-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetItem: target, wardrobe }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Color analysis failed.');
      setAnalysis(data as { summary: string; palettes: ColorPaletteSuggestion[] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze colors.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#9E5E64]">Color Theory &amp; Pairing</p>
          <h2 className="font-display text-2xl font-semibold text-[#232120]">
            Color Matching Assistant
          </h2>
          <p className="text-xs text-[#6E5D53]">
            Select any garment from your wardrobe to explore neutral, complementary, analogous, and
            contrasting pairings.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setAnalysis(null);
            }}
            aria-label="Select wardrobe garment"
            className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#232120] min-w-[240px]"
          >
            {wardrobe.length === 0 && <option value="">No wardrobe items available</option>}
            {wardrobe.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.color})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedItem || loading || !aiConfigured}
            onClick={() => selectedItem && handleAnalyze(selectedItem)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Palette className="w-4 h-4" />}
            {loading ? 'Analyzing...' : 'Analyze Color Pairings'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#B94A48]/30 bg-[#B94A48]/10 px-4 py-3 text-xs text-[#8C2F2D]">
          {errorMsg}
        </div>
      )}

      {selectedItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-2xl border border-[#E5DDD3] bg-white overflow-hidden">
            <GarmentImage
              src={selectedItem.imageUrl}
              alt={selectedItem.name}
              colorHex={selectedItem.colorHex}
              className="w-full h-64"
            />
            <div className="p-5 space-y-2">
              <p className="text-xs text-[#8C7F77]">{selectedItem.category}</p>
              <h3 className="font-semibold text-base text-[#232120]">{selectedItem.name}</h3>
              <div className="flex items-center gap-2.5 pt-2">
                <span
                  className="w-6 h-6 rounded-md border border-black/15"
                  style={{ backgroundColor: selectedItem.colorHex }}
                />
                <div className="text-xs">
                  <p className="font-medium text-[#232120]">{selectedItem.color}</p>
                  <p className="font-mono text-[#8C7F77]">{selectedItem.colorHex}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {!analysis ? (
              <div className="rounded-2xl border border-[#E5DDD3] bg-white p-8 text-center space-y-2">
                <p className="font-semibold text-[#232120]">
                  Click &ldquo;Analyze Color Pairings&rdquo; to generate palettes
                </p>
                <p className="text-xs text-[#6E5D53] max-w-md mx-auto">
                  We will map out 4 color harmonies tailored to {selectedItem.color} and surface matching
                  items already in your wardrobe.
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[#E5DDD3] bg-white p-5">
                  <p className="text-sm text-[#232120] leading-relaxed">{analysis.summary}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysis.palettes.map((pal) => {
                    const matched = pal.matchingItemIds
                      .map((id) => itemById.get(id))
                      .filter((x): x is WardrobeItem => Boolean(x));
                    return (
                      <div
                        key={pal.paletteType}
                        className="rounded-2xl border border-[#E5DDD3] bg-white p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-[#9E5E64]">{pal.paletteType}</p>
                            <h4 className="font-semibold text-base text-[#232120]">
                              {pal.colorName}
                            </h4>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-8 h-8 rounded-lg border border-black/15"
                              style={{ backgroundColor: pal.hex }}
                            />
                            <span className="text-[11px] font-mono text-[#8C7F77]">{pal.hex}</span>
                          </div>
                        </div>

                        <p className="text-xs text-[#6E5D53] leading-relaxed">{pal.explanation}</p>

                        <div className="pt-3 border-t border-[#E5DDD3]">
                          <p className="text-[11px] font-medium text-[#8C7F77] mb-2">
                            Matching Wardrobe Items
                          </p>
                          {matched.length === 0 ? (
                            <p className="text-xs text-[#8C7F77]">
                              No existing wardrobe item in this exact shade yet.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {matched.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-2.5 p-2 rounded-lg bg-[#FAF8F5] border border-[#E5DDD3]"
                                >
                                  <div className="w-9 h-9 rounded-md overflow-hidden shrink-0">
                                    <GarmentImage
                                      src={item.imageUrl}
                                      alt={item.name}
                                      colorHex={item.colorHex}
                                      className="w-full h-full"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-[#232120] truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] text-[#8C7F77]">
                                      {item.category} · {item.color}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
