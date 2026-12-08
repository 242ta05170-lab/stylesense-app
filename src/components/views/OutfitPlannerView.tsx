import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import {
  createOutfitPlan,
  deleteOutfitPlan,
  updateOutfitPlan,
} from '../../lib/firestoreService.ts';
import type { AppSection, OutfitPlan } from '../../types/stylesense.ts';
import { GarmentImage } from '../GarmentImage.tsx';

function getMondayOfWeek(offsetWeeks = 0): Date {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff + offsetWeeks * 7);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function OutfitPlannerView({ onNavigate }: { onNavigate: (s: AppSection) => void }) {
  const { firebaseUser, savedOutfits, outfitPlans, refreshOutfitsAndPlans, showToast } =
    useStyleSense();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayIso, setSelectedDayIso] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<OutfitPlan | null>(null);
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formOutfitId, setFormOutfitId] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      return {
        iso,
        dayName: d.toLocaleDateString('en-US', { weekday: 'long' }),
        shortLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      };
    });
  }, [weekOffset]);

  const plansByDate = useMemo(() => {
    const map = new Map<string, OutfitPlan[]>();
    for (const p of outfitPlans) {
      const arr = map.get(p.planDate) ?? [];
      arr.push(p);
      map.set(p.planDate, arr);
    }
    return map;
  }, [outfitPlans]);

  const selectedDayPlans = plansByDate.get(selectedDayIso) ?? [];

  const duplicateInSameWeek = useMemo(() => {
    if (!formOutfitId) return false;
    const weekIsos = new Set(weekDays.map((w) => w.iso));
    return outfitPlans.some(
      (p) =>
        p.outfitId === formOutfitId &&
        weekIsos.has(p.planDate) &&
        p.id !== editingPlan?.id
    );
  }, [formOutfitId, outfitPlans, weekDays, editingPlan]);

  const openAssign = (dateIso: string, existing?: OutfitPlan) => {
    setEditingPlan(existing ?? null);
    setFormDate(dateIso);
    setFormOutfitId(existing?.outfitId || savedOutfits[0]?.id || '');
    setFormNotes(existing?.notes || '');
    setAllowDuplicate(false);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !formOutfitId) return;
    if (duplicateInSameWeek && !allowDuplicate) return;

    setSaving(true);
    try {
      if (editingPlan) {
        await updateOutfitPlan(firebaseUser.uid, editingPlan.id, {
          outfitId: formOutfitId,
          planDate: formDate,
          notes: formNotes,
        });
        showToast('Planned outfit updated.');
      } else {
        await createOutfitPlan(firebaseUser.uid, formOutfitId, formDate, formNotes);
        showToast('Outfit scheduled on your calendar.');
      }
      await refreshOutfitsAndPlans();
      setSelectedDayIso(formDate);
      setModalOpen(false);
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (planId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteOutfitPlan(firebaseUser.uid, planId);
      await refreshOutfitsAndPlans();
      showToast('Removed planned outfit.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="rounded-2xl border border-[#E5DDD3] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#9E5E64]">Monday – Sunday Schedule</p>
          <h2 className="font-display text-2xl font-semibold text-[#232120]">
            Weekly Outfit Planner
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
            className="p-2 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] text-[#232120] hover:bg-[#F2EDE7]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="px-3.5 py-2 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] text-xs font-medium text-[#232120] hover:bg-[#F2EDE7]"
          >
            This Week
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Next week"
            className="p-2 rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] text-[#232120] hover:bg-[#F2EDE7]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openAssign(selectedDayIso)}
            disabled={savedOutfits.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#232120] text-white text-xs font-medium hover:bg-[#3A3533] disabled:opacity-50 ml-2"
          >
            <Plus className="w-3.5 h-3.5" />
            Plan Outfit
          </button>
        </div>
      </div>

      {savedOutfits.length === 0 && (
        <div className="rounded-xl border border-[#E5DDD3] bg-[#F2EDE7]/70 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm text-[#6E5D53]">
            Save an outfit in the AI Outfit Generator first so you can assign it to days of the week.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="px-4 py-2 rounded-lg bg-[#9E5E64] text-white text-xs font-medium whitespace-nowrap"
          >
            Open Outfit Generator
          </button>
        </div>
      )}

      {/* Weekly Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
        {weekDays.map((day) => {
          const dayPlans = plansByDate.get(day.iso) ?? [];
          const isSelected = selectedDayIso === day.iso;
          return (
            <div
              key={day.iso}
              onClick={() => setSelectedDayIso(day.iso)}
              className={`rounded-2xl border p-3.5 flex flex-col justify-between min-h-[210px] cursor-pointer transition-colors ${
                isSelected
                  ? 'border-[#9E5E64] bg-white'
                  : 'border-[#E5DDD3] bg-white hover:border-[#C9BDB0]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#232120]">{day.dayName.slice(0, 3)}</span>
                  <span className="text-[11px] font-mono text-[#8C7F77]">{day.shortLabel}</span>
                </div>

                {dayPlans.length === 0 ? (
                  <p className="text-xs text-[#8C7F77] py-6 text-center">No outfit planned</p>
                ) : (
                  <div className="space-y-2.5">
                    {dayPlans.map((plan) => (
                      <div
                        key={plan.id}
                        className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] overflow-hidden"
                      >
                        {plan.outfit && plan.outfit.items[0] && (
                          <GarmentImage
                            src={plan.outfit.items[0].item.imageUrl}
                            alt={plan.outfit.title}
                            colorHex={plan.outfit.items[0].item.colorHex}
                            className="w-full h-24"
                          />
                        )}
                        <div className="p-2">
                          <p className="text-xs font-semibold text-[#232120] line-clamp-1">
                            {plan.outfit?.title || 'Saved Outfit'}
                          </p>
                          <p className="text-[11px] text-[#8C7F77]">{plan.outfit?.occasion}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={savedOutfits.length === 0}
                onClick={(e) => {
                  e.stopPropagation();
                  openAssign(day.iso);
                }}
                className="mt-3 w-full py-1.5 rounded-lg border border-[#E5DDD3] text-[11px] font-medium text-[#6E5D53] hover:bg-[#F2EDE7] hover:text-[#232120] disabled:opacity-40"
              >
                + Assign
              </button>
            </div>
          );
        })}
      </div>

      {/* Daily Detailed View */}
      <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#9E5E64]" />
            <h3 className="font-semibold text-base text-[#232120]">
              Daily Detailed View · {selectedDayIso}
            </h3>
          </div>
          {savedOutfits.length > 0 && (
            <button
              type="button"
              onClick={() => openAssign(selectedDayIso)}
              className="text-xs font-medium text-[#9E5E64] hover:underline"
            >
              Add Outfit for This Date
            </button>
          )}
        </div>

        {selectedDayPlans.length === 0 ? (
          <p className="text-sm text-[#6E5D53]">
            Nothing scheduled for {selectedDayIso}. Click &ldquo;Assign&rdquo; on any day card to
            schedule a saved outfit.
          </p>
        ) : (
          <div className="space-y-4">
            {selectedDayPlans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-xl font-semibold text-[#232120]">
                      {plan.outfit?.title || 'Planned Outfit'}
                    </h4>
                    <p className="text-xs text-[#6E5D53]">
                      {plan.outfit?.occasion} · {plan.outfit?.weather} · {plan.outfit?.style}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAssign(plan.planDate, plan)}
                      className="px-3 py-1.5 rounded-lg border border-[#D8CEC2] bg-white text-xs font-medium text-[#232120]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(plan.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#B94A48]/30 bg-white text-xs font-medium text-[#8C2F2D]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                {plan.notes && (
                  <p className="text-xs text-[#6E5D53] italic">Note: {plan.notes}</p>
                )}

                {plan.outfit && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                    {plan.outfit.items.map(({ slot, item }) => (
                      <div
                        key={`${slot}-${item.id}`}
                        className="rounded-lg border border-[#E5DDD3] bg-white overflow-hidden"
                      >
                        <GarmentImage
                          src={item.imageUrl}
                          alt={item.name}
                          colorHex={item.colorHex}
                          className="w-full h-24"
                        />
                        <div className="p-2">
                          <p className="text-[11px] text-[#9E5E64] capitalize">{slot}</p>
                          <p className="text-xs font-medium text-[#232120] truncate">{item.name}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assign Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#232120]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DDD3] bg-white p-6 relative shadow-xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close planner modal"
              className="absolute right-4 top-4 p-1.5 rounded-lg text-[#6E5D53] hover:bg-[#F2EDE7]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="font-display text-xl font-semibold text-[#232120] mb-4">
              {editingPlan ? 'Edit Planned Outfit' : 'Assign Outfit to Date'}
            </h3>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">Date</label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">Saved Outfit</label>
                <select
                  value={formOutfitId}
                  onChange={(e) => {
                    setFormOutfitId(e.target.value);
                    setAllowDuplicate(false);
                  }}
                  required
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm"
                >
                  {savedOutfits.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} ({o.occasion})
                    </option>
                  ))}
                </select>
              </div>

              {duplicateInSameWeek && (
                <div className="rounded-xl border border-[#D4A359]/50 bg-[#FDF8EF] p-3.5 text-xs text-[#704E1D] space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      This outfit is already scheduled during this same week. Check below if you want
                      to repeat it intentionally.
                    </span>
                  </div>
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowDuplicate}
                      onChange={(e) => setAllowDuplicate(e.target.checked)}
                    />
                    Yes, schedule this outfit again this week
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#6E5D53] mb-1">
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Client meeting, evening dinner, pack umbrella..."
                  className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#D8CEC2] text-xs font-medium text-[#6E5D53]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || (duplicateInSameWeek && !allowDuplicate)}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#9E5E64] text-white text-xs font-medium hover:bg-[#844B50] disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
