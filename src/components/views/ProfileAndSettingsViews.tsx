import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Mail, Save, ShieldCheck } from 'lucide-react';
import { useStyleSense } from '../../context/StyleSenseContext.tsx';
import { formatFriendlyError } from '../../lib/firestoreError.ts';
import {
  saveNotificationPreferences,
  saveStylePreferences,
  updateUserProfile,
} from '../../lib/firestoreService.ts';
import { OCCASIONS, STYLE_OPTIONS } from '../../types/stylesense.ts';

export function StyleProfileView() {
  const { firebaseUser, stylePreferences, refreshPreferences, showToast } = useStyleSense();

  const [preferredStyles, setPreferredStyles] = useState<string[]>(['Minimal', 'Casual']);
  const [preferredOccasions, setPreferredOccasions] = useState<string[]>(['Office', 'Casual']);
  const [favoriteColorsText, setFavoriteColorsText] = useState('');
  const [dislikedColorsText, setDislikedColorsText] = useState('');
  const [aesthetic, setAesthetic] = useState('');
  const [fitPreferences, setFitPreferences] = useState('');
  const [styleGoals, setStyleGoals] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!stylePreferences) return;
    setPreferredStyles(stylePreferences.preferredStyles);
    setPreferredOccasions(stylePreferences.preferredOccasions);
    setFavoriteColorsText(stylePreferences.favoriteColors.join(', '));
    setDislikedColorsText(stylePreferences.dislikedColors.join(', '));
    setAesthetic(stylePreferences.aesthetic);
    setFitPreferences(stylePreferences.fitPreferences);
    setStyleGoals(stylePreferences.styleGoals);
  }, [stylePreferences]);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      const splitList = (raw: string) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      await saveStylePreferences(firebaseUser.uid, {
        preferredStyles,
        preferredOccasions,
        favoriteColors: splitList(favoriteColorsText),
        dislikedColors: splitList(dislikedColorsText),
        aesthetic,
        fitPreferences,
        styleGoals,
      });
      await refreshPreferences();
      showToast('Style profile saved. Future AI suggestions will use these preferences.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      <div className="rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-medium text-[#9E5E64]">Personalization</p>
          <h2 className="font-display text-2xl font-semibold text-[#232120]">My Style Profile</h2>
          <p className="text-xs text-[#6E5D53] mt-1">
            StyleSense AI incorporates these preferences into every outfit recommendation and stylist
            chat response.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-2">
            Preferred Clothing Styles
          </label>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => toggleItem(preferredStyles, st, setPreferredStyles)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  preferredStyles.includes(st)
                    ? 'bg-[#232120] text-[#FAF8F5]'
                    : 'border border-[#D8CEC2] bg-[#FAF8F5] text-[#6E5D53]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-2">
            Preferred Occasions
          </label>
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((occ) => (
              <button
                key={occ}
                type="button"
                onClick={() => toggleItem(preferredOccasions, occ, setPreferredOccasions)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  preferredOccasions.includes(occ)
                    ? 'bg-[#9E5E64] text-white'
                    : 'border border-[#D8CEC2] bg-[#FAF8F5] text-[#6E5D53]'
                }`}
              >
                {occ}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
              Favorite Colors (comma-separated)
            </label>
            <input
              type="text"
              value={favoriteColorsText}
              onChange={(e) => setFavoriteColorsText(e.target.value)}
              placeholder="Warm Ivory, Charcoal, Muted Rose, Camel"
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
              Disliked Colors (comma-separated)
            </label>
            <input
              type="text"
              value={dislikedColorsText}
              onChange={(e) => setDislikedColorsText(e.target.value)}
              placeholder="Neon green, bright orange..."
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
              Preferred Fashion Aesthetic
            </label>
            <input
              type="text"
              value={aesthetic}
              onChange={(e) => setAesthetic(e.target.value)}
              placeholder="Quiet Luxury, Minimalist Tailoring..."
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
              Fit &amp; Silhouette Preferences
            </label>
            <input
              type="text"
              value={fitPreferences}
              onChange={(e) => setFitPreferences(e.target.value)}
              placeholder="Relaxed tailoring, high-waist bottoms..."
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
            General Style Goals
          </label>
          <textarea
            rows={3}
            value={styleGoals}
            onChange={(e) => setStyleGoals(e.target.value)}
            placeholder="Reuse existing wardrobe pieces creatively, build a timeless capsule..."
            className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#232120] text-white text-sm font-medium hover:bg-[#3A3533] disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Style Profile
          </button>
        </div>
      </div>
    </form>
  );
}

export function SettingsView() {
  const {
    firebaseUser,
    profile,
    notificationPrefs,
    sendPasswordReset,
    resendVerification,
    refreshPreferences,
    fetchLiveWeather,
    showToast,
  } = useStyleSense();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [bio, setBio] = useState(profile?.bio || '');

  const [plannedReminders, setPlannedReminders] = useState(
    notificationPrefs?.plannedOutfitReminders ?? true
  );
  const [packingReminders, setPackingReminders] = useState(
    notificationPrefs?.travelPackingReminders ?? true
  );
  const [dailySuggestions, setDailySuggestions] = useState(
    notificationPrefs?.dailyOutfitSuggestions ?? true
  );
  const [weeklySummary, setWeeklySummary] = useState(notificationPrefs?.weeklySummary ?? true);
  const [reminderTime, setReminderTime] = useState(notificationPrefs?.reminderTime || '08:00');
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingNotifs, setSavingNotifs] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setLocation(profile.location || '');
      setBio(profile.bio || '');
    }
  }, [profile]);

  useEffect(() => {
    if (notificationPrefs) {
      setPlannedReminders(notificationPrefs.plannedOutfitReminders);
      setPackingReminders(notificationPrefs.travelPackingReminders);
      setDailySuggestions(notificationPrefs.dailyOutfitSuggestions);
      setWeeklySummary(notificationPrefs.weeklySummary);
      setReminderTime(notificationPrefs.reminderTime);
    }
  }, [notificationPrefs]);

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingAccount(true);
    try {
      await updateUserProfile(firebaseUser.uid, { fullName, location, bio });
      await refreshPreferences();
      if (location.trim()) {
        await fetchLiveWeather(location.trim());
      }
      showToast('Account profile updated.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleSaveNotifications = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingNotifs(true);
    try {
      await saveNotificationPreferences(firebaseUser.uid, {
        plannedOutfitReminders: plannedReminders,
        travelPackingReminders: packingReminders,
        dailyOutfitSuggestions: dailySuggestions,
        weeklySummary,
        reminderTime,
      });
      await refreshPreferences();
      showToast('Notification preferences updated.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    } finally {
      setSavingNotifs(false);
    }
  };

  const handleResetPassword = async () => {
    if (!firebaseUser?.email) return;
    try {
      await sendPasswordReset(firebaseUser.email);
      showToast(`Password reset email sent to ${firebaseUser.email}.`);
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  const handleResendVerify = async () => {
    try {
      await resendVerification();
      showToast('Verification email sent.');
    } catch (err) {
      showToast(formatFriendlyError(err), 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Account Profile */}
      <form
        onSubmit={handleSaveAccount}
        className="rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 space-y-5"
      >
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#232120]">Account &amp; Profile</h2>
          <p className="text-xs text-[#6E5D53] mt-1">
            Signed in as <span className="font-mono text-[#232120]">{firebaseUser?.email}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">
              Default City (for Weather)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="New York, London, Mumbai..."
              className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6E5D53] mb-1.5">Short Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Personal wardrobe focus or lifestyle notes..."
            className="w-full rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3.5 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DDD3]">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleResetPassword}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CEC2] text-[#232120] hover:bg-[#F2EDE7]"
            >
              <Mail className="w-3.5 h-3.5" />
              Send Password Reset Email
            </button>
            {firebaseUser && !firebaseUser.emailVerified && (
              <button
                type="button"
                onClick={handleResendVerify}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CEC2] text-[#9E5E64] hover:bg-[#FAF8F5]"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Verify Email Address
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={savingAccount}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#232120] text-white text-sm font-medium hover:bg-[#3A3533] disabled:opacity-60"
          >
            {savingAccount && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Account
          </button>
        </div>
      </form>

      {/* Notifications & Reminders */}
      <form
        onSubmit={handleSaveNotifications}
        className="rounded-2xl border border-[#E5DDD3] bg-white p-6 sm:p-8 space-y-5"
      >
        <div>
          <h3 className="font-display text-xl font-semibold text-[#232120]">
            Notifications &amp; Reminders
          </h3>
          <p className="text-xs text-[#6E5D53] mt-1">
            Control which reminders appear in your StyleSense studio notification center.
          </p>
        </div>

        <div className="space-y-3 text-sm">
          {[
            {
              label: 'Planned outfit reminders',
              desc: 'Show upcoming scheduled looks from your Weekly Outfit Planner.',
              checked: plannedReminders,
              onChange: setPlannedReminders,
            },
            {
              label: 'Upcoming travel packing reminders',
              desc: 'Alert when unpacked items remain before an upcoming departure date.',
              checked: packingReminders,
              onChange: setPackingReminders,
            },
            {
              label: 'Daily outfit reminder',
              desc: 'Remind you when today has no assigned outfit yet.',
              checked: dailySuggestions,
              onChange: setDailySuggestions,
            },
            {
              label: 'Weekly wardrobe summary',
              desc: 'Include weekly utilization highlights inside your dashboard.',
              checked: weeklySummary,
              onChange: setWeeklySummary,
            },
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] cursor-pointer"
            >
              <div>
                <p className="font-medium text-[#232120] text-xs sm:text-sm">{opt.label}</p>
                <p className="text-xs text-[#6E5D53] mt-0.5">{opt.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.onChange(e.target.checked)}
                className="mt-1 accent-[#9E5E64]"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#E5DDD3]">
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-[#6E5D53]">Preferred Reminder Time</label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="rounded-lg border border-[#D8CEC2] bg-[#FAF8F5] px-3 py-1.5 text-xs font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={savingNotifs}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#9E5E64] text-white text-sm font-medium hover:bg-[#844B50] disabled:opacity-60"
          >
            {savingNotifs && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}
