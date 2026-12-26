import React, { useState } from 'react';
import { Calendar, CheckCircle2, LayoutGrid, SlidersHorizontal, Trophy, Utensils } from 'lucide-react';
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

type NavTab = 'today' | 'calendar' | 'football' | 'week' | 'more';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'امروز', icon: CheckCircle2 },
  { id: 'calendar', label: 'تقویم', icon: Calendar },
  { id: 'football', label: 'فوتبال', icon: Trophy },
  { id: 'week', label: 'هفته', icon: Utensils },
  { id: 'more', label: 'بیشتر', icon: LayoutGrid },
];

export const App: React.FC = () => {
  const store = useRoutineStore();
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso());
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [changeInitialTab, setChangeInitialTab] = useState<'add' | 'remove' | 'leave'>('add');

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
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 lg:flex">
      {/* Desktop / Laptop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 ${
          isLtr ? 'lg:left-0 border-r' : 'lg:right-0 border-l'
        } bg-white dark:bg-[#121C2E] border-slate-200/80 dark:border-slate-800 p-5 justify-between z-30`}
      >
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-gradient flex items-center justify-center text-white font-extrabold text-base shadow-sm">
              {isLtr ? 'B' : 'ب'}
            </div>
            <div>
              <p className="text-base font-bold tracking-tight">{t(lang, 'appName')}</p>
              <p className="text-[11px] text-slate-400">
                {store.state.settings.profileName} · {store.state.settings.tagline}
              </p>
            </div>
          </div>

          <button
            onClick={() => openChangeModal('add')}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-brand-gradient text-white text-xs font-bold shadow-md hover:opacity-95 transition"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{t(lang, 'changePlan')}</span>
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
                      ? 'bg-[#004D98]/10 text-[#004D98] dark:bg-[#004D98]/25 dark:text-blue-200 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{navLabels[item.id]}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={() => {
            setSelectedDate(getTodayIso());
            setActiveTab('today');
          }}
          className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
        >
          {t(lang, 'backToToday')}
        </button>
      </aside>

      {/* Main Workspace Container */}
      <div className={`flex-1 ${isLtr ? 'lg:pl-64' : 'lg:pr-64'}`}>
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 backdrop-blur-md bg-slate-50/85 dark:bg-[#0B1220]/85 border-b border-slate-200/60 dark:border-slate-800/70">
          <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-2xl bg-brand-gradient flex items-center justify-center text-white font-extrabold text-sm shadow-sm">
                {isLtr ? 'B' : 'ب'}
              </div>
              <div>
                <span className="text-sm font-bold tracking-tight">{t(lang, 'appName')}</span>
                <span className="block text-[10px] text-slate-400">{store.state.settings.profileName}</span>
              </div>
            </div>

            <button
              onClick={() => {
                setSelectedDate(getTodayIso());
                setActiveTab('today');
              }}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200/80 dark:border-slate-800 text-brand-primary"
            >
              {t(lang, 'today')}
            </button>
          </div>
        </header>

        {/* Page Content (Wide on Desktop, Compact on Phone) */}
        <main className="max-w-2xl lg:max-w-6xl mx-auto px-4 lg:px-8 pt-4 lg:pt-6">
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
          isLtr ? 'right-5' : 'left-5'
        } z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-brand-gradient text-white text-xs font-bold shadow-lg active:scale-95 transition`}
      >
        <SlidersHorizontal className="w-4 h-4" />
        <span>{t(lang, 'changePlan')}</span>
      </button>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-xl border-t border-slate-200/70 dark:border-slate-800/80 safe-bottom">
        <div className="max-w-2xl mx-auto flex h-16 px-2 items-center">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition ${
                  active
                    ? 'text-brand-primary font-bold bg-slate-100/90 dark:bg-slate-800/70'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[10px]">{navLabels[item.id]}</span>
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
        <AppTourModal onDone={() => store.updateSettings({ tourDone: true })} />
      )}
    </div>
  );
};

export default App;
