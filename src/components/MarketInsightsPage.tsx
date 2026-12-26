import { BarChart3, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPkrAxis, formatPkrFull, formatPkrShort } from '../lib/format';
import type { ThemeMode } from '../lib/storage';
import { useChartColors } from '../lib/useChartColors';
import type { NamedPricePoint, StatsResponse } from '../types/api';
import { ChartSkeleton, EmptyPanel, ErrorPanel } from './States';

interface MarketInsightsPageProps {
  stats: StatsResponse | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  theme: ThemeMode;
}

function PriceBarCard({
  title,
  subtitle,
  data,
  colors,
  barColor,
  angleLabels = false,
}: {
  title: string;
  subtitle: string;
  data: NamedPricePoint[];
  colors: ReturnType<typeof useChartColors>;
  barColor: string;
  angleLabels?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs min-w-0">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      {data.length === 0 ? (
        <div className="flex h-72 items-center justify-center text-xs text-slate-400">
          No data returned for this breakdown.
        </div>
      ) : (
        <div className="h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 16, left: 6, bottom: angleLabels ? 36 : 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: colors.axis, fontSize: 12 }}
                axisLine={{ stroke: colors.grid }}
                tickLine={false}
                angle={angleLabels ? -28 : 0}
                textAnchor={angleLabels ? 'end' : 'middle'}
                interval={0}
              />
              <YAxis
                tickFormatter={formatPkrAxis}
                tick={{ fill: colors.axis, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={58}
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
                  return [`${formatPkrShort(num)} (${formatPkrFull(num)})`, 'Average price'];
                }}
              />
              <Bar dataKey="avg_price" fill={barColor} radius={[6, 6, 0, 0]} maxBarSize={52} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function MarketInsightsPage({
  stats,
  loading,
  error,
  onRefresh,
  theme,
}: MarketInsightsPageProps) {
  const colors = useChartColors(theme);

  const byBrand = useMemo(
    () => [...(stats?.by_brand || [])].sort((a, b) => b.avg_price - a.avg_price),
    [stats],
  );

  const byCity = useMemo(
    () => [...(stats?.by_city || [])].sort((a, b) => b.avg_price - a.avg_price),
    [stats],
  );

  const byYear = useMemo(
    () =>
      [...(stats?.by_year || [])]
        .map((d) => ({ ...d, yearNum: Number(d.name) }))
        .sort((a, b) => {
          if (Number.isFinite(a.yearNum) && Number.isFinite(b.yearNum)) {
            return a.yearNum - b.yearNum;
          }
          return String(a.name).localeCompare(String(b.name));
        }),
    [stats],
  );

  const byCondition = useMemo(
    () => [...(stats?.by_condition || [])].sort((a, b) => b.avg_price - a.avg_price),
    [stats],
  );
  const byFuel = useMemo(() => [...(stats?.by_fuel || [])].sort((a, b) => b.avg_price - a.avg_price), [stats]);

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Market breakdown</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Loading market averages from the prediction API...
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartSkeleton heightClass="h-72" />
          <ChartSkeleton heightClass="h-72" />
        </div>
        <ChartSkeleton heightClass="h-72" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartSkeleton heightClass="h-72" />
          <ChartSkeleton heightClass="h-72" />
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <ErrorPanel
        title="Could not load market insights"
        message={error}
        onRetry={onRefresh}
        retrying={loading}
        hint="The webhook workflow may take up to a minute to wake up on the first request."
      />
    );
  }

  if (!stats) {
    return (
      <EmptyPanel
        icon={<BarChart3 className="h-6 w-6" />}
        title="No market insights yet"
        description="Market averages will appear here once the stats endpoint returns data."
        action={
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
          >
            <RefreshCw className="h-4 w-4" />
            Load insights
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Market breakdown</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Average listed prices summarized across {stats.metrics?.rows?.toLocaleString('en-US') || '—'} dataset records
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Refreshing...' : 'Refresh data'}
        </button>
      </div>

      {error && (
        <ErrorPanel title="Could not refresh insights" message={error} onRetry={onRefresh} retrying={loading} />
      )}

      {/* Brand & City */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PriceBarCard
          title="Average price by brand"
          subtitle="Ranked from highest to lowest mean valuation"
          data={byBrand}
          colors={colors}
          barColor={colors.primaryFill}
          angleLabels={byBrand.length > 6}
        />
        <PriceBarCard
          title="Average price by city"
          subtitle="Regional differences across major Pakistani cities"
          data={byCity}
          colors={colors}
          barColor={colors.secondary}
          angleLabels={byCity.length > 6}
        />
      </div>

      {/* Trend by Year */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs min-w-0">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Average price by model year</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            How average vehicle value scales across manufacturing years
          </p>
        </div>
        {byYear.length === 0 ? (
          <div className="flex h-72 items-center justify-center text-xs text-slate-400">
            No yearly trend data available.
          </div>
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={byYear} margin={{ top: 10, right: 20, left: 6, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: colors.axis, fontSize: 12 }}
                  axisLine={{ stroke: colors.grid }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatPkrAxis}
                  tick={{ fill: colors.axis, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: colors.tooltipBg,
                    borderColor: colors.tooltipBorder,
                    borderRadius: '8px',
                    color: colors.tooltipText,
                    fontSize: '12px',
                  }}
                  labelFormatter={(label) => `Model year: ${label}`}
                  formatter={(value: unknown) => {
                    const num = Number(value);
                    return [`${formatPkrShort(num)} (${formatPkrFull(num)})`, 'Average price'];
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="avg_price"
                  stroke={colors.primary}
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: colors.primary, strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: colors.primary }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Condition & Fuel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PriceBarCard
          title="Average price by condition"
          subtitle="Mean valuation across reported vehicle condition grades"
          data={byCondition}
          colors={colors}
          barColor={colors.primaryFill}
        />
        <PriceBarCard
          title="Average price by fuel type"
          subtitle="Comparison between Petrol, Hybrid, Diesel, and CNG variants"
          data={byFuel}
          colors={colors}
          barColor={colors.secondary}
        />
      </div>
    </div>
  );
}
