import {
  ArrowUpRight,
  Download,
  History as HistoryIcon,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  csvCell,
  formatMileage,
  formatOwnersLabel,
  formatPkrAxis,
  formatPkrFull,
  formatPkrShort,
  formatRelativeDate,
} from '../lib/format';
import type { ThemeMode } from '../lib/storage';
import { useChartColors } from '../lib/useChartColors';
import type { HistoryEntry, PredictRequest } from '../types/api';
import { EmptyPanel } from './States';

interface HistoryPageProps {
  entries: HistoryEntry[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onReuseInput: (input: PredictRequest) => void;
  onGoToPredict: () => void;
  theme: ThemeMode;
}

export function HistoryPage({
  entries,
  onDelete,
  onClearAll,
  onReuseInput,
  onGoToPredict,
  theme,
}: HistoryPageProps) {
  const colors = useChartColors(theme);
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => {
      const { input } = entry;
      const haystack = [
        input.brand,
        input.model,
        String(input.year),
        input.city,
        input.condition,
        input.fuel_type,
        input.transmission,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, query]);

  const activeSelectedIds = useMemo(() => {
    const valid = new Set(entries.map((e) => e.id));
    const next = new Set<string>();
    selectedIds.forEach((id) => {
      if (valid.has(id)) next.add(id);
    });
    return next;
  }, [entries, selectedIds]);

  const selectedEntries = useMemo(
    () => entries.filter((entry) => activeSelectedIds.has(entry.id)),
    [entries, activeSelectedIds],
  );

  const allFilteredSelected =
    filteredEntries.length > 0 && filteredEntries.every((entry) => activeSelectedIds.has(entry.id));

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredEntries.forEach((entry) => next.delete(entry.id));
      } else {
        filteredEntries.forEach((entry) => next.add(entry.id));
      }
      return next;
    });
  };

  const handleExportCsv = () => {
    const rowsToExport = selectedEntries.length > 0 ? selectedEntries : filteredEntries;
    if (rowsToExport.length === 0) return;

    const headers = [
      'Date',
      'Brand',
      'Model',
      'Year',
      'Mileage (km)',
      'Engine (cc)',
      'Fuel Type',
      'Transmission',
      'City',
      'Condition',
      'Owners',
      'Currency',
      'Price Low',
      'Predicted Price',
      'Price High',
      'Note',
    ];

    const lines = [
      headers.map(csvCell).join(','),
      ...rowsToExport.map((entry) =>
        [
          entry.createdAt,
          entry.input.brand,
          entry.input.model,
          entry.input.year,
          entry.input.mileage_km,
          entry.result.engine_cc,
          entry.input.fuel_type,
          entry.input.transmission,
          entry.input.city,
          entry.input.condition,
          entry.input.owners,
          entry.result.currency,
          entry.result.price_low,
          entry.result.predicted_price,
          entry.result.price_high,
          entry.result.note || '',
        ]
          .map(csvCell)
          .join(','),
      ),
    ];

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gaarivalue-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const compareData = useMemo(() => {
    return selectedEntries.map((entry, idx) => ({
      name: `${entry.input.brand} ${entry.input.model} '${String(entry.input.year).slice(-2)}${
        selectedEntries.length > 1 ? ` #${idx + 1}` : ''
      }`,
      low: entry.result.price_low,
      predicted: entry.result.predicted_price,
      high: entry.result.price_high,
    }));
  }, [selectedEntries]);

  if (entries.length === 0) {
    return (
      <EmptyPanel
        icon={<HistoryIcon className="h-6 w-6" />}
        title="No saved predictions yet"
        description="Every estimate you run on the Predict page is saved locally in your browser so you can search, export to CSV, and compare vehicles side by side."
        action={
          <button
            type="button"
            onClick={onGoToPredict}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700"
          >
            Estimate your first car
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, model, year, city..."
            aria-label="Search prediction history"
            className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-8 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEntries.length === 0 && selectedEntries.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {selectedEntries.length > 0 ? `Export selected (${selectedEntries.length})` : 'Export CSV'}
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-red-600 dark:text-red-400 transition-colors hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-2.5 py-1">
              <span className="text-xs font-medium text-red-700 dark:text-red-300 whitespace-nowrap">
                Delete all?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setSelectedIds(new Set());
                  setConfirmClear(false);
                }}
                className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Compare Chart for Selected Rows */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Compare selected estimates
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedEntries.length === 0
                ? 'Select rows in the table below to compare their low, estimated, and high PKR values.'
                : `Comparing ${selectedEntries.length} selected ${selectedEntries.length === 1 ? 'vehicle' : 'vehicles'}`}
            </p>
          </div>
          {selectedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
            >
              Clear selection
            </button>
          )}
        </div>

        {selectedEntries.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
            Check at least one row to display the comparison chart.
          </div>
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={compareData}
                margin={{ top: 10, right: 20, left: 6, bottom: compareData.length > 3 ? 28 : 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: colors.axis, fontSize: 12 }}
                  axisLine={{ stroke: colors.grid }}
                  tickLine={false}
                  angle={compareData.length > 3 ? -18 : 0}
                  textAnchor={compareData.length > 3 ? 'end' : 'middle'}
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
                  formatter={(value: unknown, name: unknown) => [
                    formatPkrShort(Number(value)),
                    String(name),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="low" name="Low" fill={colors.mutedBar} radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar
                  dataKey="predicted"
                  name="Estimated"
                  fill={colors.primaryFill}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
                <Bar dataKey="high" name="High" fill={colors.secondary} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* History Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    aria-label="Select all visible history rows"
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 accent-teal-600 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Specs</th>
                <th className="px-4 py-3">City / Condition</th>
                <th className="px-4 py-3 text-right">Estimate</th>
                <th className="px-4 py-3 text-right">Range</th>
                <th className="px-4 py-3">Saved</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No saved predictions match “{query}”.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const isSelected = activeSelectedIds.has(entry.id);
                  const currency = entry.result.currency || 'PKR';
                  return (
                    <tr
                      key={entry.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-teal-50/60 dark:bg-teal-950/25'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(entry.id)}
                          aria-label={`Select ${entry.input.brand} ${entry.input.model} ${entry.input.year}`}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 accent-teal-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {entry.input.brand} {entry.input.model}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {entry.input.year} · {entry.result.engine_cc.toLocaleString('en-US')} cc
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div className="tabular-nums">{formatMileage(entry.input.mileage_km)}</div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {entry.input.fuel_type} · {entry.input.transmission}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div>{entry.input.city}</div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {entry.input.condition} · {formatOwnersLabel(entry.input.owners)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                          {formatPkrShort(entry.result.predicted_price, currency)}
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-slate-400">
                          {formatPkrFull(entry.result.predicted_price, currency)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatPkrShort(entry.result.price_low, currency)} –{' '}
                        {formatPkrShort(entry.result.price_high, currency)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {formatRelativeDate(entry.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onReuseInput(entry.input)}
                            title="Load into predictor"
                            aria-label={`Load ${entry.input.brand} ${entry.input.model} into predictor`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400 transition-colors"
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(entry.id)}
                            title="Delete row"
                            aria-label={`Delete ${entry.input.brand} ${entry.input.model} entry`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Showing {filteredEntries.length} of {entries.length} saved{' '}
          {entries.length === 1 ? 'prediction' : 'predictions'}
        </div>
      </div>
    </div>
  );
}
