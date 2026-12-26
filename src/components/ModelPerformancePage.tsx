import { Activity, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { formatFeatureLabel, formatPkrAxis, formatPkrFull, formatPkrShort } from '../lib/format';
import type { ThemeMode } from '../lib/storage';
import { useChartColors } from '../lib/useChartColors';
import type { StatsResponse } from '../types/api';
import { ChartSkeleton, EmptyPanel, ErrorPanel, KpiSkeleton } from './States';

interface ModelPerformancePageProps {
  stats: StatsResponse | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  theme: ThemeMode;
}

export function ModelPerformancePage({
  stats,
  loading,
  error,
  onRefresh,
  theme,
}: ModelPerformancePageProps) {
  const colors = useChartColors(theme);

  const importanceData = useMemo(() => {
    if (!stats?.feature_importance) return [];
    return [...stats.feature_importance]
      .sort((a, b) => b.importance - a.importance)
      .map((item) => ({
        label: formatFeatureLabel(item.feature),
        rawFeature: item.feature,
        importance: item.importance,
        importancePct: Number((item.importance * 100).toFixed(2)),
      }));
  }, [stats]);

  const scatterData = useMemo(() => stats?.actual_vs_predicted || [], [stats]);

  const scatterBounds = useMemo(() => {
    if (scatterData.length === 0) return { min: 0, max: 1_000_000 };
    let min = Infinity;
    let max = -Infinity;
    for (const pt of scatterData) {
      if (Number.isFinite(pt.actual)) {
        min = Math.min(min, pt.actual);
        max = Math.max(max, pt.actual);
      }
      if (Number.isFinite(pt.predicted)) {
        min = Math.min(min, pt.predicted);
        max = Math.max(max, pt.predicted);
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return { min: 0, max: 1_000_000 };
    }
    const pad = (max - min) * 0.04 || max * 0.05;
    return {
      min: Math.max(0, Math.floor(min - pad)),
      max: Math.ceil(max + pad),
    };
  }, [scatterData]);

  // Detect whether importance values are 0-1 fractions, 0-100 percentages, or PKR impact scores
  const importanceMode = useMemo<'fraction' | 'percent' | 'pkr'>(() => {
    if (importanceData.length === 0) return 'fraction';
    if (importanceData.every((item) => item.importance <= 1.0001)) return 'fraction';
    if (importanceData.every((item) => item.importance <= 100.01)) return 'percent';
    return 'pkr';
  }, [importanceData]);

  const chartImportance = useMemo(
    () =>
      importanceData.map((item) => ({
        ...item,
        displayValue: importanceMode === 'fraction' ? Number((item.importance * 100).toFixed(2)) : item.importance,
      })),
    [importanceData, importanceMode],
  );

  // Format MAPE nicely whether upstream returns 0.085 or 8.5
  const formattedMape = useMemo(() => {
    const mape = stats?.metrics?.mape;
    if (mape === undefined || !Number.isFinite(mape)) return '—';
    const pct = mape < 1 && mape > 0 ? mape * 100 : mape;
    return `${pct.toFixed(1)}%`;
  }, [stats]);

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiSkeleton />
          <KpiSkeleton />
          <KpiSkeleton />
          <KpiSkeleton />
          <KpiSkeleton />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartSkeleton heightClass="h-80" />
          <ChartSkeleton heightClass="h-80" />
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <ErrorPanel
        title="Could not load model performance"
        message={error}
        onRetry={onRefresh}
        retrying={loading}
        hint="The webhook workflow may take up to a minute to wake up on the first request."
      />
    );
  }

  if (!stats?.metrics) {
    return (
      <EmptyPanel
        icon={<Activity className="h-6 w-6" />}
        title="No performance metrics yet"
        description="Model evaluation metrics, feature importance, and actual vs predicted plots will load once the stats webhook responds."
        action={
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
          >
            <RefreshCw className="h-4 w-4" />
            Load metrics
          </button>
        }
      />
    );
  }

  const { metrics } = stats;
  const importanceHeight = Math.max(280, chartImportance.length * 36 + 48);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Evaluation summary</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Holdout validation metrics reported by the live prediction service
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Refreshing...' : 'Refresh metrics'}
        </button>
      </div>

      {error && (
        <ErrorPanel title="Could not refresh metrics" message={error} onRetry={onRefresh} retrying={loading} />
      )}

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Algorithm</div>
          <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-white leading-snug break-words">
            {metrics.model || '—'}
          </div>
          <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Active estimator</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">R² score</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {Number.isFinite(metrics.r2) ? metrics.r2.toFixed(3) : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Variance explained</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">MAPE</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formattedMape}
          </div>
          <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Mean abs. % error</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">MAE (PKR)</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {Number.isFinite(metrics.mae) ? formatPkrShort(metrics.mae) : '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
            {Number.isFinite(metrics.mae) ? formatPkrFull(metrics.mae) : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Training rows</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {Number.isFinite(metrics.rows) ? metrics.rows.toLocaleString('en-US') : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Synthetic records</div>
        </div>
      </div>

      {/* Feature Importance & Actual vs Predicted */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs min-w-0">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Feature importance</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {importanceMode === 'pkr'
                ? 'Average PKR impact when each feature is varied or permuted'
                : 'Relative influence of each vehicle attribute on price predictions'}
            </p>
          </div>
          {chartImportance.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-xs text-slate-400">
              No feature importance scores returned.
            </div>
          ) : (
            <div style={{ height: `${importanceHeight}px` }} className="w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartImportance}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => (importanceMode === 'pkr' ? formatPkrAxis(Number(v)) : `${v}%`)}
                    tick={{ fill: colors.axis, fontSize: 12 }}
                    axisLine={{ stroke: colors.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={136}
                    tick={{ fill: colors.axis, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: colors.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                    contentStyle={{
                      backgroundColor: colors.tooltipBg,
                      borderColor: colors.tooltipBorder,
                      borderRadius: '8px',
                      color: colors.tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => {
                      const num = Number(value);
                      if (importanceMode === 'pkr') {
                        return [`${formatPkrShort(num)} (${formatPkrFull(num)})`, 'Impact'];
                      }
                      return [`${num.toFixed(2)}%`, 'Importance'];
                    }}
                  />
                  <Bar dataKey="displayValue" fill={colors.primaryFill} radius={[0, 6, 6, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs min-w-0">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Actual vs predicted</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Points closer to the dashed diagonal indicate stronger accuracy
              </p>
            </div>
            <span className="text-xs font-mono text-amber-700 dark:text-amber-400">Ideal: y = x</span>
          </div>
          {scatterData.length === 0 ? (
            <div className="flex h-80 items-center justify-center text-xs text-slate-400">
              No actual vs predicted sample points returned.
            </div>
          ) : (
            <div className="h-[360px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 20, left: 6, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
                  <XAxis
                    type="number"
                    dataKey="actual"
                    name="Actual price"
                    domain={[scatterBounds.min, scatterBounds.max]}
                    tickFormatter={formatPkrAxis}
                    tick={{ fill: colors.axis, fontSize: 12 }}
                    axisLine={{ stroke: colors.grid }}
                    tickLine={false}
                    label={{
                      value: 'Actual price (PKR)',
                      position: 'insideBottom',
                      offset: -12,
                      fill: colors.axis,
                      fontSize: 12,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="predicted"
                    name="Predicted price"
                    domain={[scatterBounds.min, scatterBounds.max]}
                    tickFormatter={formatPkrAxis}
                    tick={{ fill: colors.axis, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <ZAxis range={[36, 36]} />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3', stroke: colors.axis }}
                    contentStyle={{
                      backgroundColor: colors.tooltipBg,
                      borderColor: colors.tooltipBorder,
                      borderRadius: '8px',
                      color: colors.tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      formatPkrShort(Number(value)),
                      String(name),
                    ]}
                  />
                  <ReferenceLine
                    segment={[
                      { x: scatterBounds.min, y: scatterBounds.min },
                      { x: scatterBounds.max, y: scatterBounds.max },
                    ]}
                    stroke={colors.referenceLine}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    ifOverflow="extendDomain"
                  />
                  <Scatter
                    name="Predictions"
                    data={scatterData}
                    fill={colors.primaryFill}
                    fillOpacity={0.65}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
