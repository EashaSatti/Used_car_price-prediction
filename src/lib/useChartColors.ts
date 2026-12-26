import { useMemo } from 'react';
import type { ThemeMode } from './storage';

export function useChartColors(theme: ThemeMode) {
  return useMemo(() => {
    const isDark = theme === 'dark';
    return {
      isDark,
      primary: isDark ? '#2dd4bf' : '#0d9488', // teal-400 / teal-600
      primaryFill: isDark ? '#14b8a6' : '#0d9488',
      secondary: isDark ? '#38bdf8' : '#0f2942', // sky-400 / deep navy
      mutedBar: isDark ? '#334155' : '#cbd5e1',
      grid: isDark ? '#1e293b' : '#e2e8f0',
      axis: isDark ? '#94a3b8' : '#64748b',
      tooltipBg: isDark ? '#0f172a' : '#ffffff',
      tooltipBorder: isDark ? '#334155' : '#e2e8f0',
      tooltipText: isDark ? '#f1f5f9' : '#0f172a',
      referenceLine: isDark ? '#f59e0b' : '#d97706',
    };
  }, [theme]);
}
