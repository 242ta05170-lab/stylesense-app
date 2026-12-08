import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CalendarCheck,
  Camera,
  ImagePlus,
  Loader2,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import {
  createWardrobeItem,
  deleteWardrobeItem,
  updateWardrobeItem,
} from '../../lib/firestoreService.ts';
import {
  CLOTHING_CATEGORIES,
  OCCASIONS,
  PATTERN_OPTIONS,
  SEASON_OPTIONS,
  STYLE_OPTIONS,
  type AppSection,
  type ClothingCategory,
  type WardrobeItem,
} from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';
import { LogOutfitModal } from '../LogOutfitModal.tsx';

interface WardrobeViewProps {
  onNavigate: (section: AppSection) => void;
  onSelectForColorMatch?: (itemId: string) => void;
}

const EMPTY_FORM = {
  name: '',
  category: 'Tops' as ClothingCategory,
  itemType: '',
  color: '',
  colorHex: '#6E5D53',
  pattern: 'Solid',
  season: 'All-Season',
  occasion: 'Casual',
  style: 'Minimal',
  brand: '',
  notes: '',
  imageUrl: '',
};

async function readFileAsResizedDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ dataUrl: outUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function WardrobeView({ onNavigate, onSelectForColorMatch }: WardrobeViewProps) {
  const {
    firebaseUser,
    wardrobe,
    aiConfigured,
    refreshWardrobeAndOutfits,
    showToast,
  } = useStyleSense();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [colorFilter, setColorFilter] = useState<string>('All');
  const [seasonFilter, setSeasonFilter] = useState<string>('All');
  const [occasionFilter, setOccasionFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'recent' | 'category'>('recent');

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WardrobeItem | null>(null);
  const [detailItem, setDetailItem] = useState<WardrobeItem | null>(null);
  const [logTargetItem, setLogTargetItem] = useState<WardrobeItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, []);

  const uniqueColors = useMemo(
    () => Array.from(new Set(wardrobe.map((w) => w.color).filter(Boolean))).sort(),
    [wardrobe]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = wardrobe.filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      if (colorFilter !== 'All' && item.color !== colorFilter) return false;
      if (seasonFilter !== 'All' && item.season !== seasonFilter) return false;
      if (occasionFilter !== 'All' && item.occasion !== occasionFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.itemType} ${item.color} ${item.brand} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'category') {
      return [...list].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    }
    return list;
  }, [wardrobe, search, catFilter, colorFilter, seasonFilter, occasionFilter, sortBy]);

  const openAdd = () => {
    stopCameraStream();
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setCameraError(null);
    setFormOpen(true);
  };

  const openEdit = (item: WardrobeItem) => {
    stopCameraStream();
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      itemType: item.itemType,
      color: item.color,
      colorHex: item.colorHex || '#6E5D53',
      pattern: item.pattern,
      season: item.season,
      occasion: item.occasion,
      style: item.style,
      brand: item.brand,
      notes: item.notes,
      imageUrl: item.imageUrl,
    });
    setFormError(null);
    setCameraError(null);
    setDetailItem(null);
    setFormOpen(true);
  };

  const closeFormModal = () => {
    stopCameraStream();
    setCameraError(null);
    setFormOpen(false);
  };

  const processAndUploadImage = async (dataUrl: string, mimeType: string) => {
    setFormError(null);
    setUploading(true);
    try {
      const upRes = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
      });
      const upData = await upRes.json();
      if (!upRes.ok) throw new Error(upData.error || 'Image upload failed');
      setForm((prev) => ({ ...prev, imageUrl: upData.imageUrl }));
      showToast('Photo ready. Detecting garment details...');

      if (aiConfigured) {
        setAnalyzing(true);
        try {
          const aiRes = await fetch('/api/ai/analyze-clothing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
          });
          if (aiRes.ok) {
            const detected = await aiRes.json();
            const validCat = CLOTHING_CATEGORIES.includes(detected.category)
              ? (detected.category as ClothingCategory)
              : 'Tops';
            setForm((prev) => ({
              ...prev,
              name: prev.name || detected.name || '',
              category: validCat,
              itemType: prev.itemType || detected.itemType || '',
              color: detected.color || prev.color,
              colorHex: /^#[0-9a-fA-F]{6}$/.test(detected.colorHex) ? detected.colorHex : prev.colorHex,
              pattern: detected.pattern || prev.pattern,
              season: detected.season || prev.season,
              occasion: detected.occasion || prev.occasion,
              style: detected.style || prev.style,
              notes: prev.notes || detected.notes || '',
            }));
            showToast('AI suggested garment attributes—review and adjust before saving.');
          }
        } finally {
          setAnalyzing(false);
        }
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCameraStream();
    setCameraError(null);
    setFormError(null);
    setUploading(true);
    try {
      const { dataUrl, mimeType } = await readFileAsResizedDataUrl(file);
      const safeMime = mimeType === 'image/png' || mimeType === 'image/webp' ? mimeType : 'image/jpeg';
      await processAndUploadImage(dataUrl, safeMime);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to read selected image.');
      setUploading(false);
    }
  };

  const startCamera = async (facing: 'environment' | 'user' = cameraFacing) => {
    setFormError(null);
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera preview is unavailable in this browser. Use the mobile camera capture option below.');
      return;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    setCameraStarting(true);
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      stopCameraStream();
      setCameraError(
        'Camera permission was denied or no camera was detected. You can use the mobile camera picker below or upload from gallery.'
      );
    } finally {
      setCameraStarting(false);
    }
  };

  const handleSwitchCamera = async () => {
    const next = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(next);
    await startCamera(next);
  };

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera stream is still initializing. Please try again.');
      return;
    }

    const maxDim = 960;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not capture photo frame.');
      return;
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCameraStream();
    await processAndUploadImage(dataUrl, 'image/jpeg');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setFormError(null);

    if (!form.name.trim()) {
      setFormError('Please enter a clothing name.');
      return;
    }
    if (!form.color.trim()) {
      setFormError('Please enter the dominant color.');
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        await updateWardrobeItem(firebaseUser.uid, editingItem.id, form);
        showToast('Garment updated.');
      } else {
        await createWardrobeItem(firebaseUser.uid, form);
        showToast('Garment added to your wardrobe.');
      }
      await refreshWardrobeAndOutfits();
      closeFormModal();
    } catch (err) {
      setFormError(formatFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: WardrobeItem) => {
    if (!firebaseUser || deletingId) return;
    setDeletingId(item.id);
    try {
      await deleteWardrobeItem(firebaseUser.uid, item.id);
      await refreshWardrobeAndOutfits();
      setDetailItem((prev) => (prev?.id === item.id ? null : prev));
      showToast(`Removed "${item.name}" from wardrobe.`);
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-2xl border border-[#E5DDD3] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#8C7F77] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by garment name, brand, color, or note..."
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] pl-10 pr-4 py-2 text-sm text-[#232120] focus:outline-none focus:border-[#9E5E64]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#232120] text-[#FAF8F5] text-sm font-medium hover:bg-[#3A3533] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Clothing
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs text-[#232120]"
          >
            <option value="All">All Categories</option>
            {CLOTHING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={colorFilter}
            onChange={(e) => setColorFilter(e.target.value)}
            aria-label="Filter by color"
            className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs text-[#232120]"
          >
            <option value="All">All Colors</option>
            {uniqueColors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            aria-label="Filter by season"
            className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs text-[#232120]"
          >
            <option value="All">All Seasons</option>
            {SEASON_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={occasionFilter}
            onChange={(e) => setOccasionFilter(e.target.value)}
            aria-label="Filter by occasion"
            className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs text-[#232120]"
          >
            <option value="All">All Occasions</option>
            {OCCASIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'category')}
            aria-label="Sort garments"
            className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-xs text-[#232120]"
          >
            <option value="recent">Sort: Recently Added</option>
            <option value="category">Sort: Category</option>
          </select>
        </div>
      </div>

      {/* Gallery */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CEC2] bg-white p-12 text-center space-y-3">
          <p className="font-display text-xl font-semibold text-[#232120]">
            {wardrobe.length === 0 ? 'No garments in your wardrobe yet' : 'No matching garments found'}
          </p>
          <p className="text-sm text-[#6E5D53] max-w-md mx-auto">
            {wardrobe.length === 0
              ? 'Upload photos from your device or add items manually to unlock AI outfit combinations.'
              : 'Adjust your search query or clear filters to see more clothing items.'}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50]"
          >
            <Plus className="w-4 h-4" />
            Add First Garment
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#E5DDD3] bg-white overflow-hidden flex flex-col group"
            >
              <button
                type="button"
                onClick={() => setDetailItem(item)}
                className="relative w-full h-56 overflow-hidden bg-[#F2EDE7] text-left"
              >
                <GarmentImage
                  src={item.imageUrl}
                  alt={item.name}
                  colorHex={item.colorHex}
                  className="w-full h-full group-hover:scale-[1.02] transition-transform duration-200"
                />
              </button>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-[#8C7F77] mb-1">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15 inline-block"
                        style={{ backgroundColor: item.colorHex || '#6E5D53' }}
                      />
                      {item.color}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.season}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailItem(item)}
                    className="font-semibold text-sm text-[#232120] hover:text-[#9E5E64] text-left line-clamp-1"
                  >
                    {item.name}
                  </button>
                  <p className="text-xs text-[#6E5D53] mt-0.5 line-clamp-1">
                    {item.occasion} · {item.style}
                    {item.brand ? ` · ${item.brand}` : ''}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#E5DDD3] flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-[#6E5D53]">
                    {item.wearCount} wear{item.wearCount === 1 ? '' : 's'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit ${item.name}`}
                      className="p-1.5 rounded-md text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 rounded-md text-[#6E5D53] hover:bg-[#B94A48]/10 hover:text-[#8C2F2D] disabled:opacity-50"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-[#232120]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E5DDD3] bg-white overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-xl">
            <div className="md:col-span-5 bg-[#F2EDE7] min-h-[260px]">
              <GarmentImage
                src={detailItem.imageUrl}
                alt={detailItem.name}
                colorHex={detailItem.colorHex}
                className="w-full h-full min-h-[260px]"
              />
            </div>
            <div className="md:col-span-7 p-6 flex flex-col justify-between gap-4 relative">
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Close item details"
                className="absolute right-4 top-4 p-1.5 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7]"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-3 pr-6">
                <p className="text-xs text-[#9E5E64] font-medium">
                  {detailItem.category} {detailItem.itemType ? `· ${detailItem.itemType}` : ''}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#232120]">
                  {detailItem.name}
                </h3>
                <div className="grid grid-cols-2 gap-y-2 text-xs pt-2 border-t border-[#E5DDD3]">
                  <span className="text-[#8C7F77]">Color</span>
                  <span className="text-[#232120] font-medium flex items-center gap-1.5">
                    <span
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: detailItem.colorHex }}
                    />
                    {detailItem.color}
                  </span>
                  <span className="text-[#8C7F77]">Pattern</span>
                  <span className="text-[#232120]">{detailItem.pattern}</span>
                  <span className="text-[#8C7F77]">Season</span>
                  <span className="text-[#232120]">{detailItem.season}</span>
                  <span className="text-[#8C7F77]">Occasion</span>
                  <span className="text-[#232120]">{detailItem.occasion}</span>
                  <span className="text-[#8C7F77]">Style</span>
                  <span className="text-[#232120]">{detailItem.style}</span>
                  <span className="text-[#8C7F77]">Brand</span>
                  <span className="text-[#232120]">{detailItem.brand || '—'}</span>
                  <span className="text-[#8C7F77]">Wears Logged</span>
                  <span className="text-[#232120] font-mono tabular-nums">{detailItem.wearCount}</span>
                </div>
                {detailItem.notes && (
                  <p className="text-xs text-[#6E5D53] leading-relaxed pt-2 border-t border-[#E5DDD3]">
                    {detailItem.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5DDD3]">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    setLogTargetItem(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533]"
                >
                  <CalendarCheck className="w-3.5 h-3.5" />
                  Log as Worn
                </button>
                {onSelectForColorMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectForColorMatch(detailItem.id);
                      setDetailItem(null);
                      onNavigate('color-matcher');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9E5E64] text-white text-xs font-medium hover:bg-[#844B50]"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Match Colors
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(detailItem)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CEC2] text-xs font-medium text-[#232120] hover:bg-[#F2EDE7]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(detailItem)}
                  disabled={deletingId === detailItem.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#B94A48]/30 text-xs font-medium text-[#8C2F2D] hover:bg-[#B94A48]/10 ml-auto disabled:opacity-50"
                >
                  {deletingId === detailItem.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-[#232120]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 relative shadow-xl">
            <button
              type="button"
              onClick={closeFormModal}
              aria-label="Close garment form"
              className="absolute right-5 top-5 p-1.5 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="font-display text-2xl font-semibold text-[#232120] mb-1">
              {editingItem ? 'Edit Clothing Item' : 'Add Clothing to Wardrobe'}
            </h3>
            <p className="text-xs text-[#6E5D53] mb-5">
              Upload from your gallery or take a photo with your camera for instant preview and AI attribute detection.
            </p>

            {formError && (
              <div className="mb-4 rounded-lg border border-[#B94A48]/30 bg-[#B94A48]/10 px-4 py-3 text-xs text-[#8C2F2D]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              {/* Image Capture & Upload */}
              <div className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-4 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-[#D8CEC2] bg-white shrink-0">
                    <GarmentImage
                      src={form.imageUrl}
                      alt={form.name || 'Garment preview'}
                      colorHex={form.colorHex}
                      className="w-full h-full"
                    />
                    {form.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, imageUrl: '' }))}
                        aria-label="Remove photo preview"
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-[#232120]/75 text-white hover:bg-[#232120]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] cursor-pointer transition-colors">
                        {uploading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5" />
                        )}
                        {uploading ? 'Uploading...' : 'Upload from Gallery'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/*"
                          onChange={handleImageUpload}
                          disabled={uploading}
                          className="hidden"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => (cameraOpen ? stopCameraStream() : startCamera())}
                        disabled={uploading || cameraStarting}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D8CEC2] bg-white text-[#232120] text-xs font-medium hover:bg-[#F2EDE7] disabled:opacity-60 transition-colors"
                      >
                        {cameraStarting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-[#9E5E64]" />
                        )}
                        {cameraOpen ? 'Close Camera' : 'Take Photo'}
                      </button>
                    </div>

                    {analyzing && (
                      <p className="text-xs text-[#9E5E64] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                        Analyzing garment category and dominant color...
                      </p>
                    )}
                    <p className="text-[11px] text-[#8C7F77]">
                      {form.imageUrl
                        ? 'Preview ready. Review or edit detected attributes below before saving.'
                        : 'Select an existing garment photo or open your camera to capture one instantly.'}
                    </p>
                  </div>
                </div>

                {cameraOpen && (
                  <div className="rounded-xl border border-[#D8CEC2] bg-[#232120] overflow-hidden">
                    <div className="relative aspect-[4/3] max-h-72 w-full bg-black flex items-center justify-center">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                      {cameraStarting && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-xs gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Starting camera...
                        </div>
                      )}
                    </div>
                    <div className="p-3 bg-[#FAF8F5] border-t border-[#E5DDD3] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCapturePhoto}
                          disabled={cameraStarting || uploading}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9E5E64] text-white text-xs font-medium hover:bg-[#844B50] disabled:opacity-60"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Capture Photo
                        </button>
                        <button
                          type="button"
                          onClick={handleSwitchCamera}
                          disabled={cameraStarting}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8CEC2] bg-white text-xs font-medium text-[#232120] hover:bg-[#F2EDE7]"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Switch Camera
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={stopCameraStream}
                        className="px-3 py-2 rounded-lg text-xs font-medium text-[#6E5D53] hover:text-[#232120]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {cameraError && (
                  <div className="rounded-lg border border-[#D8CEC2] bg-white p-3 space-y-2">
                    <p className="text-xs text-[#6E5D53]">{cameraError}</p>
                    <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] text-xs font-medium text-[#232120] hover:bg-[#F2EDE7] cursor-pointer">
                      <Camera className="w-3.5 h-3.5 text-[#9E5E64]" />
                      Open Native Camera / Photo Picker
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                    Clothing Name *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ivory Linen Button-Down"
                    required
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ClothingCategory })
                    }
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  >
                    {CLOTHING_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                    Clothing Type
                  </label>
                  <input
                    type="text"
                    value={form.itemType}
                    onChange={(e) => setForm({ ...form, itemType: e.target.value })}
                    placeholder="Oversized shirt, Ankle boot, Kurta..."
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                    Color &amp; Swatch *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={form.colorHex}
                      onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                      aria-label="Color swatch"
                      className="w-10 h-9 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={form.color}
                      onChange={(e) => setForm({ ...form, color: e.target.value })}
                      placeholder="Warm Ivory, Charcoal, Muted Rose..."
                      required
                      className="flex-1 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">Pattern</label>
                  <select
                    value={form.pattern}
                    onChange={(e) => setForm({ ...form, pattern: e.target.value })}
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  >
                    {PATTERN_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">Season</label>
                  <select
                    value={form.season}
                    onChange={(e) => setForm({ ...form, season: e.target.value })}
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  >
                    {SEASON_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">Occasion</label>
                  <select
                    value={form.occasion}
                    onChange={(e) => setForm({ ...form, occasion: e.target.value })}
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  >
                    {OCCASIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E5D53] mb-1">Style</label>
                  <select
                    value={form.style}
                    onChange={(e) => setForm({ ...form, style: e.target.value })}
                    className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                  >
                    {STYLE_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                  Brand (optional)
                </label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="Optional brand or label"
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Fit, fabric care, or favorite pairing ideas..."
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#232120]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="px-4 py-2 rounded-lg border border-[#D8CEC2] text-sm font-medium text-[#6E5D53] hover:text-[#232120]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingItem ? 'Save Changes' : 'Add to Wardrobe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <LogOutfitModal
        open={Boolean(logTargetItem)}
        onClose={() => setLogTargetItem(null)}
        initialSelectedIds={logTargetItem ? [logTargetItem.id] : []}
        initialOccasion={logTargetItem?.occasion}
        onNavigate={onNavigate}
      />
    </div>
  );
}
