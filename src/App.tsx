import { useCallback, useEffect, useState } from 'react';
import { HistoryPage } from './components/HistoryPage';
import { type HealthState, Layout } from './components/Layout';
import { MarketInsightsPage } from './components/MarketInsightsPage';
import { ModelPerformancePage } from './components/ModelPerformancePage';
import { PredictPage } from './components/PredictPage';
import { SetupScreen } from './components/SetupScreen';
import { ApiClientError, fetchConfig, fetchHealth, fetchOptions, fetchStats } from './lib/api';
import { loadHistory, loadTheme, saveHistory, saveTheme, type ThemeMode } from './lib/storage';
import type {
  ConfigResponse,
  HistoryEntry,
  OptionsResponse,
  PageId,
  PredictRequest,
  PredictResponse,
  StatsResponse,
} from './types/api';

function generateEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('predict');
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());

  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [configChecking, setConfigChecking] = useState(true);

  const [healthState, setHealthState] = useState<HealthState>('checking');
  const [healthModel, setHealthModel] = useState<string | undefined>(undefined);
  const [healthRefreshing, setHealthRefreshing] = useState(false);

  const [options, setOptions] = useState<OptionsResponse | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [pendingPrefill, setPendingPrefill] = useState<PredictRequest | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const checkHealth = useCallback(async () => {
    setHealthRefreshing(true);
    try {
      const res = await fetchHealth();
      const statusLower = String(res?.status || '').toLowerCase();
      const isOk = statusLower === 'ok' || statusLower === 'healthy' || statusLower === 'up' || statusLower === 'online';
      setHealthState(isOk ? 'online' : 'offline');
      setHealthModel(res?.model);
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError &&
        (err.code === 'N8N_BASE_URL_MISSING' || err.code === 'N8N_BASE_URL_INVALID')
      ) {
        setHealthState('unconfigured');
        setConfig({ configured: false, code: err.code, detail: err.message });
      } else {
        setHealthState('offline');
      }
      setHealthModel(undefined);
    } finally {
      setHealthRefreshing(false);
    }
  }, []);

  const loadCatalogOptions = useCallback(async () => {
    setOptionsLoading(true);
    setOptionsError(null);
    try {
      const data = await fetchOptions();
      setOptions(data);
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError &&
        (err.code === 'N8N_BASE_URL_MISSING' || err.code === 'N8N_BASE_URL_INVALID')
      ) {
        setConfig({ configured: false, code: err.code, detail: err.message });
        setHealthState('unconfigured');
      }
      setOptionsError(err instanceof Error ? err.message : 'Failed to load car options.');
    } finally {
      setOptionsLoading(false);
    }
  }, []);

  const loadMarketStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await fetchStats();
      setStats(data);
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError &&
        (err.code === 'N8N_BASE_URL_MISSING' || err.code === 'N8N_BASE_URL_INVALID')
      ) {
        setConfig({ configured: false, code: err.code, detail: err.message });
        setHealthState('unconfigured');
      }
      setStatsError(err instanceof Error ? err.message : 'Failed to load market statistics.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const initialize = useCallback(async () => {
    setConfigChecking(true);
    try {
      const cfg = await fetchConfig();
      setConfig(cfg);
      if (!cfg.configured) {
        setHealthState('unconfigured');
        setHealthModel(undefined);
        return;
      }
      setHealthState('checking');
      await Promise.allSettled([checkHealth(), loadCatalogOptions()]);
    } catch {
      setConfig({ configured: false, detail: 'Unable to reach the local proxy server.' });
      setHealthState('offline');
    } finally {
      setConfigChecking(false);
    }
  }, [checkHealth, loadCatalogOptions]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  // Lazily fetch /api/stats when visiting Market Insights or Model Performance
  useEffect(() => {
    if (
      (activePage === 'insights' || activePage === 'performance') &&
      config?.configured &&
      !stats &&
      !statsLoading &&
      !statsError
    ) {
      void loadMarketStats();
    }
  }, [activePage, config?.configured, stats, statsLoading, statsError, loadMarketStats]);

  const handlePredictionSaved = useCallback((input: PredictRequest, result: PredictResponse) => {
    const entry: HistoryEntry = {
      id: generateEntryId(),
      createdAt: new Date().toISOString(),
      input,
      result: {
        predicted_price: result.predicted_price,
        price_low: result.price_low,
        price_high: result.price_high,
        currency: result.currency || 'PKR',
        engine_cc: result.engine_cc,
        note: result.note,
      },
    };
    setHistory((prev) => {
      const updated = [entry, ...prev].slice(0, 100);
      saveHistory(updated);
      return updated;
    });
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveHistory(updated);
      return updated;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
  }, []);

  const handleReuseInput = useCallback((input: PredictRequest) => {
    setPendingPrefill(input);
    setActivePage('predict');
  }, []);

  const clearPrefill = useCallback(() => {
    setPendingPrefill(null);
  }, []);

  const handleRefreshHealth = useCallback(() => {
    if (!config?.configured) {
      void initialize();
    } else {
      void checkHealth();
    }
  }, [config?.configured, initialize, checkHealth]);

  const showSetupScreen = config !== null && !config.configured && activePage !== 'history';

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      healthState={healthState}
      healthModel={healthModel}
      onRefreshHealth={handleRefreshHealth}
      healthRefreshing={healthRefreshing || configChecking}
      theme={theme}
      onToggleTheme={toggleTheme}
      historyCount={history.length}
    >
      {showSetupScreen ? (
        <SetupScreen
          reason={config.detail}
          code={config.code}
          checking={configChecking}
          onRecheck={() => void initialize()}
        />
      ) : activePage === 'predict' ? (
        <PredictPage
          options={options}
          optionsLoading={configChecking || optionsLoading}
          optionsError={optionsError}
          onRetryOptions={() => void loadCatalogOptions()}
          onPredictionSaved={handlePredictionSaved}
          pendingPrefill={pendingPrefill}
          onClearPrefill={clearPrefill}
          theme={theme}
        />
      ) : activePage === 'insights' ? (
        <MarketInsightsPage
          stats={stats}
          loading={statsLoading}
          error={statsError}
          onRefresh={() => void loadMarketStats()}
          theme={theme}
        />
      ) : activePage === 'performance' ? (
        <ModelPerformancePage
          stats={stats}
          loading={statsLoading}
          error={statsError}
          onRefresh={() => void loadMarketStats()}
          theme={theme}
        />
      ) : (
        <HistoryPage
          entries={history}
          onDelete={handleDeleteHistory}
          onClearAll={handleClearHistory}
          onReuseInput={handleReuseInput}
          onGoToPredict={() => setActivePage('predict')}
          theme={theme}
        />
      )}
    </Layout>
  );
}
