import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/AppShell.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AnalyticsView } from './components/views/AnalyticsView.tsx';
import { ColorMatcherView } from './components/views/ColorMatcherView.tsx';
import { DashboardView } from './components/views/DashboardView.tsx';
import { HistoryView } from './components/views/HistoryView.tsx';
import { OutfitGeneratorView } from './components/views/OutfitGeneratorView.tsx';
import { OutfitPlannerView } from './components/views/OutfitPlannerView.tsx';
import {
  SettingsView,
  StyleProfileView,
} from './components/views/ProfileAndSettingsViews.tsx';
import { SmartPackingView } from './components/views/SmartPackingView.tsx';
import { StylistChatView } from './components/views/StylistChatView.tsx';
import { WardrobeView } from './components/views/WardrobeView.tsx';
import { useStyleSense } from './context/StyleSenseContext.tsx';
import type { AppSection } from './types/stylesense.ts';

export default function App() {
  const { authReady, firebaseUser, dataLoading } = useStyleSense();
  const [section, setSection] = useState<AppSection>('dashboard');
  const [colorMatchItemId, setColorMatchItemId] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center gap-3 text-[#6E5D53]">
        <Loader2 className="w-6 h-6 animate-spin text-[#9E5E64]" />
        <p className="text-sm">Preparing StyleSense...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LandingPage />;
  }

  return (
    <AppShell activeSection={section} onNavigate={setSection}>
      {dataLoading && (
        <div className="rounded-xl border border-[#E5DDD3] bg-white px-4 py-3 text-xs text-[#6E5D53] flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9E5E64]" />
          <span>Syncing your wardrobe with Cloud Firestore...</span>
        </div>
      )}

      {section === 'dashboard' && <DashboardView onNavigate={setSection} />}
      {section === 'wardrobe' && (
        <WardrobeView
          onNavigate={setSection}
          onSelectForColorMatch={(id) => setColorMatchItemId(id)}
        />
      )}
      {section === 'generator' && <OutfitGeneratorView onNavigate={setSection} />}
      {section === 'chat' && <StylistChatView />}
      {section === 'color-matcher' && <ColorMatcherView initialItemId={colorMatchItemId} />}
      {section === 'planner' && <OutfitPlannerView onNavigate={setSection} />}
      {section === 'packing' && <SmartPackingView />}
      {section === 'history' && <HistoryView />}
      {section === 'analytics' && <AnalyticsView onNavigate={setSection} />}
      {section === 'profile' && <StyleProfileView />}
      {section === 'settings' && <SettingsView />}
    </AppShell>
  );
}
