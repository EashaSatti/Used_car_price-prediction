import {
  Activity,
  BarChart3,
  Calculator,
  CarFront,
  History,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { ThemeMode } from '../lib/storage';
import type { PageId } from '../types/api';

export type HealthState = 'checking' | 'online' | 'offline' | 'unconfigured';

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  healthState: HealthState;
  healthModel?: string;
  onRefreshHealth: () => void;
  healthRefreshing: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  historyCount: number;
  children: ReactNode;
}

const NAV_ITEMS: { id: PageId; label: string; shortLabel: string; icon: typeof Calculator }[] = [
  { id: 'predict', label: 'Predict', shortLabel: 'Predict', icon: Calculator },
  { id: 'insights', label: 'Market Insights', shortLabel: 'Insights', icon: BarChart3 },
  { id: 'performance', label: 'Model Performance', shortLabel: 'Model', icon: Activity },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
];

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  predict: {
    title: 'Price Predictor',
    subtitle: 'Estimate used car prices across Pakistan',
  },
  insights: {
    title: 'Market Insights',
    subtitle: 'Average price patterns by brand, city, year, condition, and fuel',
  },
  performance: {
    title: 'Model Performance',
    subtitle: 'Accuracy metrics, feature importance, and residual fit',
  },
  history: {
    title: 'Prediction History',
    subtitle: 'Review, export, and compare your saved estimates',
  },
};

export function Layout({
  activePage,
  onNavigate,
  healthState,
  healthModel,
  onRefreshHealth,
  healthRefreshing,
  theme,
  onToggleTheme,
  historyCount,
  children,
}: LayoutProps) {
  const statusDotClass =
    healthState === 'online'
      ? 'bg-emerald-500'
      : healthState === 'offline'
        ? 'bg-red-500'
        : healthState === 'unconfigured'
          ? 'bg-amber-500'
          : 'bg-slate-400';

  const statusText =
    healthState === 'online'
      ? 'API Online'
      : healthState === 'offline'
        ? 'API Offline'
        : healthState === 'unconfigured'
          ? 'Setup Required'
          : 'Checking API';

  const pageMeta = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex">
      {/* Desktop Deep Navy Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:left-0 bg-[#0B192C] text-slate-200 z-30 border-r border-slate-800/80">
        <div className="flex h-16 items-center gap-3 px-5 border-b border-slate-800/80">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-400">
            <CarFront className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-white truncate">GaariValue</div>
            <div className="text-[11px] text-slate-400 truncate">Pakistan Used Cars</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${
                  isActive
                    ? 'bg-teal-500/15 text-teal-300'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-400' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'history' && historyCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <div className="font-medium text-slate-300">Active model</div>
          <div className="truncate font-mono text-[11px] text-slate-400">
            {healthState === 'online' && healthModel ? healthModel : '—'}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 md:pl-64 pb-16 md:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex md:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B192C] text-teal-400">
              <CarFront className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {pageMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* API Status Indicator (explicitly requested by user) */}
            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={healthRefreshing}
              title="Check API health"
              aria-label={`${statusText}. Click to refresh API health.`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${statusDotClass}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{statusText}</span>
              <span className="sm:hidden">
                {healthState === 'online' ? 'Online' : healthState === 'offline' ? 'Offline' : healthState === 'unconfigured' ? 'Setup' : '...'}
              </span>
              <RefreshCw
                className={`h-3 w-3 text-slate-400 ${healthRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>

        {/* Required Footer on Every Page */}
        <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 px-4 sm:px-6 lg:px-8 py-4">
          <div className="mx-auto max-w-[1400px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-slate-500 dark:text-slate-400">
            <p>Demo estimates from a model trained on synthetic data. Not a real market valuation.</p>
            <p className="text-slate-400 dark:text-slate-500">GaariValue · Pakistan</p>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#0B192C] border-t border-slate-800 grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-400 ${
                isActive ? 'text-teal-400' : 'text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
