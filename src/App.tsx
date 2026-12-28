import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, HelpCircle, LayoutGrid, SlidersHorizontal, Trophy, Utensils } from 'lucide-react';
import { useRoutineStore } from './store/useRoutineStore';
import { getTodayIso } from './engine/jalali';
import { t } from './i18n';
import { TodayView } from './components/TodayView';
import { CalendarView } from './components/CalendarView';
import { FootballView } from './components/FootballView';
import { WeekView } from './components/WeekView';
import { MoreView } from './components/MoreView';
import { ChangeModal } from './components/ChangeModal';
import { OnboardingModal } from './components/OnboardingModal';
import { AppTourModal } from './components/AppTourModal';
import { HelpGuideModal } from './components/HelpGuideModal';

type NavTab = 'today' | 'calendar' | 'football' | 'week' | 'more';

const NAV_ITEMS: { id: NavTab; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', icon: CheckCircle2 },
  { id: 'calendar', icon: Calendar },
  { id: 'football', icon: Trophy },
  { id: 'week', icon: Utensils },
  { id: 'more', icon: LayoutGrid },
];

export const App: React.FC = () => {
  const store = useRoutineStore();
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [changeInitialTab, setChangeInitialTab] = useState<'add' | 'remove' | 'leave'>('add');
  const [helpOpen, setHelpOpen] = useState(false);

  // Handle PWA Home-Screen Shortcut actions (?action=adjust | ?action=water)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const act = params.get('action');
    if (act === 'adjust') {
      setChangeInitialTab('add');
      setChangeModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (act === 'water') {
      store.adjustWater(getTodayIso(), 0.25);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const lang = store.state.settings.language ?? 'fa';
  const isLtr = lang === 'en';
  const mods = store.state.settings.enabledModules;
  const navLabels: Record<NavTab, string> = {
    today: t(lang, 'navToday'),
    calendar: t(lang, 'navCalendar'),
    football: t(lang, 'navFootball'),
    week: t(lang, 'navWeek'),
    more: t(lang, 'navMore'),
  };
  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.id === 'football' && !mods.football) return false;
    if (item.id === 'week' && !mods.diet && !mods.work) return false;
    return true;
  });

  const openChangeModal = (initial: 'add' | 'remove' | 'leave' = 'add') => {
    setChangeInitialTab(initial);
    setChangeModalOpen(true);
  };

  return (
    <div className="min-h-screen theme-page text-slate-900 dark:text-slate-100 lg:flex transition-colors duration-300">
      {/* Desktop / Laptop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 ${
          isLtr ? 'lg:left-0 border-r' : 'lg:right-0 border-l'
        } border-slate-200/70 dark:border-slate-800/80 p-5 justify-between z-30`}
        style={{ backgroundColor: 'var(--surface-card)' }}
      >
        <div className="space-y-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-2xl bg-brand-gradient flex items-center justify-center text-white font-extrabold text-base shadow-sm">
              {isLtr ? 'B' : 'ب'}
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold tracking-tight truncate">{t(lang, 'appName')}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {store.state.settings.profileName}
              </p>
            </div>
          </div>

          <button
            onClick={() => openChangeModal('add')}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-brand-gradient text-white text-xs font-bold shadow-sm hover:opacity-95 transition"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span className="truncate">{t(lang, 'changePlan')}</span>
          </button>

          <nav className="space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition ${
                    active
                      ? 'bg-brand-soft text-brand-primary dark:text-white font-bold'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{navLabels[item.id]}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => setHelpOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition"
          >
            <HelpCircle className="w-4 h-4 text-brand-primary" />
            <span>{isLtr ? 'Feature Guide' : 'راهنمای امکانات'}</span>
          </button>
          <button
            onClick={() => {
              setSelectedDate(getTodayIso());
              setActiveTab('today');
            }}
            className="w-full py-2.5 rounded-2xl theme-subtle text-xs font-semibold text-slate-700 dark:text-slate-200 hover:opacity-90 transition"
          >
            {t(lang, 'backToToday')}
          </button>
        </div>
      </aside>

      {/* Main Workspace Container */}
      <div className={`flex-1 min-w-0 ${isLtr ? 'lg:pl-64' : 'lg:pr-64'}`}>
        {/* Minimal Mobile Top Bar */}
        <header
          className="lg:hidden sticky top-0 z-30 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-800/60"
          style={{ backgroundColor: 'color-mix(in srgb, var(--surface-page) 86%, transparent)' }}
        >
          <div className="max-w-2xl mx-auto px-4 h-13 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 shrink-0 rounded-xl bg-brand-gradient flex items-center justify-center text-white font-extrabold text-sm shadow-xs">
                {isLtr ? 'B' : 'ب'}
              </div>
              <div className="min-w-0 leading-tight">
                <span className="block text-sm font-bold tracking-tight truncate">{t(lang, 'appName')}</span>
                <span className="block text-[10px] text-slate-400 truncate">
                  {store.state.settings.profileName}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setHelpOpen(true)}
                className="p-2 rounded-xl theme-card text-slate-500 hover:text-brand-primary"
                aria-label={isLtr ? 'Help & Guide' : 'راهنما'}
                title={isLtr ? 'Feature Guide' : 'راهنمای امکانات'}
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setSelectedDate(getTodayIso());
                  setActiveTab('today');
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded-xl theme-card text-brand-primary"
              >
                {t(lang, 'today')}
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="max-w-2xl lg:max-w-6xl mx-auto px-3.5 sm:px-4 lg:px-8 pt-3.5 lg:pt-6">
          {activeTab === 'today' && (
            <TodayView
              store={store}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onOpenChangeModal={openChangeModal}
            />
          )}
          {activeTab === 'calendar' && (
            <CalendarView
              store={store}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onJumpToTodayView={(iso) => {
                setSelectedDate(iso);
                setActiveTab('today');
              }}
            />
          )}
          {activeTab === 'football' && (
            <FootballView
              store={store}
              onJumpToDay={(iso) => {
                setSelectedDate(iso);
                setActiveTab('today');
              }}
            />
          )}
          {activeTab === 'week' && (
            <WeekView
              store={store}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          )}
          {activeTab === 'more' && <MoreView store={store} selectedDate={selectedDate} />}
        </main>
      </div>

      {/* Mobile Floating Action Button */}
      <button
        onClick={() => openChangeModal('add')}
        className={`lg:hidden fixed bottom-20 ${
          isLtr ? 'right-4' : 'left-4'
        } z-40 flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-brand-gradient text-white text-xs font-bold shadow-lg active:scale-95 transition`}
      >
        <SlidersHorizontal className="w-4 h-4 shrink-0" />
        <span>{t(lang, 'changePlan')}</span>
      </button>

      {/* Minimal Mobile Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 backdrop-blur-xl border-t border-slate-200/60 dark:border-slate-800/70 safe-bottom"
        style={{ backgroundColor: 'color-mix(in srgb, var(--surface-card) 92%, transparent)' }}
      >
        <div className="max-w-2xl mx-auto flex h-15 px-1.5 items-center gap-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition ${
                  active
                    ? 'text-brand-primary font-bold bg-brand-soft'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${active ? 'stroke-[2.4]' : ''}`} />
                <span className="text-[10px] truncate max-w-full px-1">{navLabels[item.id]}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Change Modal */}
      {changeModalOpen && (
        <ChangeModal
          store={store}
          selectedDate={selectedDate}
          initialTab={changeInitialTab}
          onClose={() => setChangeModalOpen(false)}
        />
      )}

      {/* First-time Onboarding */}
      {!store.state.settings.onboarded && <OnboardingModal store={store} />}

      {/* 5-step Guided Tour right after onboarding (skippable) */}
      {store.state.settings.onboarded && !store.state.settings.tourDone && (
        <AppTourModal lang={lang} onDone={() => store.updateSettings({ tourDone: true })} />
      )}

      {/* In-app Help & Feature Guide */}
      {helpOpen && (
        <HelpGuideModal
          lang={lang}
          onClose={() => setHelpOpen(false)}
          onReplayTour={() => store.updateSettings({ tourDone: false })}
        />
      )}
    </div>
  );
};

export default App;
