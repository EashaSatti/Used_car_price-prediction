import { CarFront, Clock, Gauge, Loader2, Sparkles } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { postPredict } from '../lib/api';
import {
  formatMileage,
  formatMileageAxis,
  formatOwnersLabel,
  formatPkrAxis,
  formatPkrFull,
  formatPkrShort,
} from '../lib/format';
import type { ThemeMode } from '../lib/storage';
import { useChartColors } from '../lib/useChartColors';
import type { OptionsResponse, PredictRequest, PredictResponse } from '../types/api';
import { ChartSkeleton, EmptyPanel, ErrorPanel, FormSkeleton, SkeletonBlock } from './States';

interface PredictPageProps {
  options: OptionsResponse | null;
  optionsLoading: boolean;
  optionsError: string | null;
  onRetryOptions: () => void;
  onPredictionSaved: (input: PredictRequest, result: PredictResponse) => void;
  pendingPrefill: PredictRequest | null;
  onClearPrefill: () => void;
  theme: ThemeMode;
}

const SLIDER_DEFAULT_MAX = 300_000;

export function PredictPage({
  options,
  optionsLoading,
  optionsError,
  onRetryOptions,
  onPredictionSaved,
  pendingPrefill,
  onClearPrefill,
  theme,
}: PredictPageProps) {
  const colors = useChartColors(theme);

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState<number>(2020);
  const [mileageInput, setMileageInput] = useState<string>('50000');
  const [fuelType, setFuelType] = useState('');
  const [transmission, setTransmission] = useState('');
  const [city, setCity] = useState('');
  const [condition, setCondition] = useState('');
  const [owners, setOwners] = useState<number>(1);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [predicting, setPredicting] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<PredictRequest | null>(null);

  const wakeTimerRef = useRef<number | null>(null);

  const brands = useMemo(() => {
    if (!options?.catalog) return [];
    return Object.keys(options.catalog).sort((a, b) => a.localeCompare(b));
  }, [options]);

  const modelsForBrand = useMemo(() => {
    if (!options?.catalog || !brand || !options.catalog[brand]) return [];
    return Object.keys(options.catalog[brand]).sort((a, b) => a.localeCompare(b));
  }, [options, brand]);

  const spec = useMemo(() => {
    if (!options?.catalog || !brand || !model) return null;
    return options.catalog[brand]?.[model] ?? null;
  }, [options, brand, model]);

  const yearsForModel = useMemo(() => {
    if (!spec) return [];
    const list: number[] = [];
    for (let y = spec.year_max; y >= spec.year_min; y -= 1) {
      list.push(y);
    }
    return list;
  }, [spec]);

  // Initialize form defaults once options arrive
  useEffect(() => {
    if (!options || brands.length === 0) return;
    if (brand && options.catalog[brand]) return;

    const firstBrand = brands[0];
    const firstModels = Object.keys(options.catalog[firstBrand] || {}).sort((a, b) => a.localeCompare(b));
    const firstModel = firstModels[0] || '';
    const firstSpec = firstModel ? options.catalog[firstBrand][firstModel] : null;

    setBrand(firstBrand);
    setModel(firstModel);
    if (firstSpec) {
      setYear(firstSpec.year_max);
      setFuelType(firstSpec.fuel_types[0] || '');
      setTransmission(firstSpec.transmissions[0] || '');
    }
    if (options.cities.length > 0 && !city) {
      setCity(options.cities[0]);
    }
    if (options.conditions.length > 0 && !condition) {
      setCondition(options.conditions[0]);
    }
    if (options.owners.length > 0) {
      setOwners(options.owners[0]);
    }
  }, [options, brands, brand, city, condition]);

  // Apply prefill from History page when requested
  useEffect(() => {
    if (!pendingPrefill || !options?.catalog) return;
    const targetBrand = options.catalog[pendingPrefill.brand] ? pendingPrefill.brand : brands[0];
    if (!targetBrand) {
      onClearPrefill();
      return;
    }
    const availableModels = Object.keys(options.catalog[targetBrand] || {});
    const targetModel = availableModels.includes(pendingPrefill.model)
      ? pendingPrefill.model
      : availableModels[0] || '';
    const targetSpec = targetModel ? options.catalog[targetBrand][targetModel] : null;

    setBrand(targetBrand);
    setModel(targetModel);
    if (targetSpec) {
      const clampedYear = Math.min(Math.max(pendingPrefill.year, targetSpec.year_min), targetSpec.year_max);
      setYear(clampedYear);
      setFuelType(
        targetSpec.fuel_types.includes(pendingPrefill.fuel_type)
          ? pendingPrefill.fuel_type
          : targetSpec.fuel_types[0] || '',
      );
      setTransmission(
        targetSpec.transmissions.includes(pendingPrefill.transmission)
          ? pendingPrefill.transmission
          : targetSpec.transmissions[0] || '',
      );
    }
    setMileageInput(String(pendingPrefill.mileage_km));
    if (options.cities.includes(pendingPrefill.city)) {
      setCity(pendingPrefill.city);
    }
    if (options.conditions.includes(pendingPrefill.condition)) {
      setCondition(pendingPrefill.condition);
    }
    if (options.owners.includes(pendingPrefill.owners)) {
      setOwners(pendingPrefill.owners);
    }
    setFieldErrors({});
    onClearPrefill();
  }, [pendingPrefill, options, brands, onClearPrefill]);

  // Clean up wake timer on unmount
  useEffect(() => {
    return () => {
      if (wakeTimerRef.current !== null) {
        window.clearTimeout(wakeTimerRef.current);
      }
    };
  }, []);

  const handleBrandChange = (nextBrand: string) => {
    setBrand(nextBrand);
    setFieldErrors((prev) => ({ ...prev, brand: '', model: '' }));
    if (!options?.catalog[nextBrand]) return;
    const nextModels = Object.keys(options.catalog[nextBrand]).sort((a, b) => a.localeCompare(b));
    const nextModel = nextModels[0] || '';
    setModel(nextModel);
    const nextSpec = nextModel ? options.catalog[nextBrand][nextModel] : null;
    if (nextSpec) {
      setYear((current) => Math.min(Math.max(current, nextSpec.year_min), nextSpec.year_max));
      setFuelType((current) => (nextSpec.fuel_types.includes(current) ? current : nextSpec.fuel_types[0] || ''));
      setTransmission((current) =>
        nextSpec.transmissions.includes(current) ? current : nextSpec.transmissions[0] || '',
      );
    }
  };

  const handleModelChange = (nextModel: string) => {
    setModel(nextModel);
    setFieldErrors((prev) => ({ ...prev, model: '' }));
    const nextSpec = options?.catalog[brand]?.[nextModel];
    if (nextSpec) {
      setYear((current) => Math.min(Math.max(current, nextSpec.year_min), nextSpec.year_max));
      setFuelType((current) => (nextSpec.fuel_types.includes(current) ? current : nextSpec.fuel_types[0] || ''));
      setTransmission((current) =>
        nextSpec.transmissions.includes(current) ? current : nextSpec.transmissions[0] || '',
      );
    }
  };

  const parsedMileage = mileageInput.trim() === '' ? NaN : Number(mileageInput);
  const sliderMax = Math.max(SLIDER_DEFAULT_MAX, Number.isFinite(parsedMileage) ? Math.ceil(parsedMileage / 50_000) * 50_000 : SLIDER_DEFAULT_MAX);
  const sliderValue = Number.isFinite(parsedMileage) ? Math.min(Math.max(0, parsedMileage), sliderMax) : 0;

  const validate = (): PredictRequest | null => {
    const errors: Record<string, string> = {};
    if (!brand) errors.brand = 'Select a brand.';
    if (!model) errors.model = 'Select a model.';
    if (!spec) {
      errors.model = 'Selected model is not available in the catalog.';
    } else {
      if (!Number.isInteger(year) || year < spec.year_min || year > spec.year_max) {
        errors.year = `Year must be between ${spec.year_min} and ${spec.year_max}.`;
      }
      if (!fuelType || !spec.fuel_types.includes(fuelType)) {
        errors.fuel_type = 'Select a valid fuel type.';
      }
      if (!transmission || !spec.transmissions.includes(transmission)) {
        errors.transmission = 'Select a valid transmission.';
      }
    }

    if (!Number.isFinite(parsedMileage) || parsedMileage < 0) {
      errors.mileage_km = 'Enter a mileage of 0 km or higher.';
    } else if (!Number.isInteger(parsedMileage)) {
      errors.mileage_km = 'Mileage must be a whole number.';
    } else if (parsedMileage > 2_000_000) {
      errors.mileage_km = 'Enter a mileage under 2,000,000 km.';
    }

    if (!city) errors.city = 'Select a city.';
    if (!condition) errors.condition = 'Select a vehicle condition.';
    if (!Number.isInteger(owners) || owners < 1) errors.owners = 'Select number of owners.';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return null;

    return {
      brand,
      model,
      year,
      mileage_km: parsedMileage,
      fuel_type: fuelType,
      transmission,
      city,
      condition,
      owners,
    };
  };

  const runPrediction = async (payload: PredictRequest) => {
    setPredicting(true);
    setWakingUp(false);
    setPredictError(null);

    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
    }
    wakeTimerRef.current = window.setTimeout(() => {
      setWakingUp(true);
    }, 8_000);

    try {
      const response = await postPredict(payload);
      setResult(response);
      setLastSubmitted(payload);
      onPredictionSaved(payload, response);
    } catch (err: unknown) {
      setPredictError(err instanceof Error ? err.message : 'Unable to estimate price. Please try again.');
    } finally {
      if (wakeTimerRef.current !== null) {
        window.clearTimeout(wakeTimerRef.current);
        wakeTimerRef.current = null;
      }
      setWakingUp(false);
      setPredicting(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const payload = validate();
    if (!payload) return;
    void runPrediction(payload);
  };

  const rangePositionPct = useMemo(() => {
    if (!result) return 50;
    const span = result.price_high - result.price_low;
    if (span <= 0) return 50;
    const pct = ((result.predicted_price - result.price_low) / span) * 100;
    return Math.min(Math.max(pct, 4), 96);
  }, [result]);

  const sortedYearCurve = useMemo(() => {
    if (!result?.year_curve) return [];
    return [...result.year_curve].sort((a, b) => a.year - b.year);
  }, [result]);

  const sortedMileageCurve = useMemo(() => {
    if (!result?.mileage_curve) return [];
    return [...result.mileage_curve].sort((a, b) => a.mileage_km - b.mileage_km);
  }, [result]);

  const currency = result?.currency || 'PKR';

  if (optionsLoading && !options) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <FormSkeleton />
        </div>
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="h-12 w-60" />
            <SkeletonBlock className="h-4 w-44" />
            <SkeletonBlock className="h-3 w-full" />
          </div>
          <ChartSkeleton />
        </div>
      </div>
    );
  }

  if (optionsError && !options) {
    return (
      <ErrorPanel
        title="Could not load vehicle catalog"
        message={optionsError}
        onRetry={onRetryOptions}
        retrying={optionsLoading}
        hint="The webhook workflow may take up to a minute to wake up on the first request."
      />
    );
  }

  const sliderProgress = sliderMax > 0 ? Math.min(100, Math.max(0, (sliderValue / sliderMax) * 100)) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Valuation Form */}
      <section
        aria-label="Vehicle details form"
        className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs"
      >
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Vehicle details</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Select specifications from the live catalog to request a price estimate.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Brand & Model */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="gv-brand" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Brand
              </label>
              <select
                id="gv-brand"
                value={brand}
                onChange={(e) => handleBrandChange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {brands.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.brand && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.brand}</p>}
            </div>

            <div>
              <label htmlFor="gv-model" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Model
              </label>
              <select
                id="gv-model"
                value={model}
                onChange={(e) => handleModelChange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {modelsForBrand.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.model && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.model}</p>}
            </div>
          </div>

          {/* Year & Read-only Engine CC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="gv-year" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Model year
              </label>
              <select
                id="gv-year"
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value));
                  setFieldErrors((prev) => ({ ...prev, year: '' }));
                }}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {yearsForModel.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              {fieldErrors.year && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.year}</p>}
            </div>

            <div>
              <label htmlFor="gv-engine" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Engine capacity
              </label>
              <div
                id="gv-engine"
                className="flex h-10 items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 text-sm font-mono tabular-nums text-slate-700 dark:text-slate-300"
              >
                <span className="inline-flex items-center gap-2">
                  <Gauge className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {spec ? `${spec.engine_cc.toLocaleString('en-US')} cc` : '—'}
                </span>
                <span className="font-sans text-[11px] text-slate-400">Read-only</span>
              </div>
            </div>
          </div>

          {/* Fuel Type & Transmission */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="gv-fuel" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Fuel type
              </label>
              <select
                id="gv-fuel"
                value={fuelType}
                onChange={(e) => {
                  setFuelType(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, fuel_type: '' }));
                }}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {(spec?.fuel_types || []).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.fuel_type && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.fuel_type}</p>
              )}
            </div>

            <div>
              <label htmlFor="gv-transmission" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Transmission
              </label>
              <select
                id="gv-transmission"
                value={transmission}
                onChange={(e) => {
                  setTransmission(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, transmission: '' }));
                }}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {(spec?.transmissions || []).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.transmission && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.transmission}</p>
              )}
            </div>
          </div>

          {/* Mileage input + slider */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="gv-mileage" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Mileage (km)
              </label>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {Number.isFinite(parsedMileage) ? formatMileage(parsedMileage) : '—'}
              </span>
            </div>
            <input
              id="gv-mileage"
              type="number"
              inputMode="numeric"
              min={0}
              max={2000000}
              step={500}
              value={mileageInput}
              onChange={(e) => {
                setMileageInput(e.target.value);
                setFieldErrors((prev) => ({ ...prev, mileage_km: '' }));
              }}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            <div className="mt-3">
              <input
                type="range"
                aria-label="Mileage slider"
                min={0}
                max={sliderMax}
                step={1000}
                value={sliderValue}
                onChange={(e) => {
                  setMileageInput(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, mileage_km: '' }));
                }}
                style={{
                  background: `linear-gradient(to right, #0d9488 0%, #0d9488 ${sliderProgress}%, ${colors.isDark ? '#334155' : '#e2e8f0'} ${sliderProgress}%, ${colors.isDark ? '#334155' : '#e2e8f0'} 100%)`,
                }}
                className="gv-slider w-full cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
                <span>0 km</span>
                <span>{formatMileageAxis(sliderMax / 2)} km</span>
                <span>{formatMileageAxis(sliderMax)} km</span>
              </div>
            </div>
            {fieldErrors.mileage_km && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.mileage_km}</p>
            )}
          </div>

          {/* City & Owners */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="gv-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Registration city
              </label>
              <select
                id="gv-city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, city: '' }));
                }}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {(options?.cities || []).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              {fieldErrors.city && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.city}</p>}
            </div>

            <div>
              <label htmlFor="gv-owners" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Owners
              </label>
              <select
                id="gv-owners"
                value={owners}
                onChange={(e) => {
                  setOwners(Number(e.target.value));
                  setFieldErrors((prev) => ({ ...prev, owners: '' }));
                }}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                {(options?.owners || []).map((item) => (
                  <option key={item} value={item}>
                    {formatOwnersLabel(item)}
                  </option>
                ))}
              </select>
              {fieldErrors.owners && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.owners}</p>
              )}
            </div>
          </div>

          {/* Condition segmented buttons */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Condition</span>
            <div
              role="radiogroup"
              aria-label="Vehicle condition"
              className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
            >
              {(options?.conditions || []).map((item) => {
                const selected = condition === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setCondition(item);
                      setFieldErrors((prev) => ({ ...prev, condition: '' }));
                    }}
                    className={`flex-1 min-w-[76px] rounded-md px-3 py-2 text-xs font-medium transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
                      selected
                        ? 'bg-white dark:bg-slate-950 text-teal-700 dark:text-teal-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            {fieldErrors.condition && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.condition}</p>
            )}
          </div>

          {/* Submit button */}
          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              disabled={predicting}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-70 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {predicting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Estimating price...
                </>
              ) : (
                'Estimate price'
              )}
            </button>

            {predicting && wakingUp && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Server waking up... This may take up to a minute.</span>
              </div>
            )}
          </div>
        </form>
      </section>

      {/* Right Column: Valuation Result & Charts */}
      <section aria-label="Valuation results" className="lg:col-span-7 space-y-6 min-w-0">
        {predictError && (
          <ErrorPanel
            title="Prediction failed"
            message={predictError}
            onRetry={() => {
              const payload = validate();
              if (payload) void runPrediction(payload);
            }}
            retrying={predicting}
          />
        )}

        {predicting && !result && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <SkeletonBlock className="h-4 w-40" />
                <SkeletonBlock className="h-4 w-24" />
              </div>
              <SkeletonBlock className="h-12 w-64" />
              <SkeletonBlock className="h-4 w-40" />
              <SkeletonBlock className="h-3 w-full" />
              {wakingUp && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 pt-1">
                  Server waking up...
                </p>
              )}
            </div>
            <ChartSkeleton heightClass="h-64" />
            <ChartSkeleton heightClass="h-64" />
          </div>
        )}

        {!result && !predicting && !predictError && (
          <EmptyPanel
            icon={<CarFront className="h-6 w-6" />}
            title="Ready to estimate a price"
            description="Choose a car brand, model, mileage, city, and condition on the left, then click Estimate price to view the PKR valuation, price range, and market sensitivity charts."
          />
        )}

        {result && lastSubmitted && (
          <div className={`space-y-6 transition-opacity ${predicting ? 'opacity-60' : 'opacity-100'}`}>
            {/* Hero Estimate Card */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Estimated market value
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lastSubmitted.brand} {lastSubmitted.model} · {lastSubmitted.year}
                </p>
              </div>

              <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <div className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {formatPkrShort(result.predicted_price, currency)}
                </div>
                <div className="font-mono text-sm tabular-nums text-slate-500 dark:text-slate-400">
                  {formatPkrFull(result.predicted_price, currency)}
                </div>
              </div>

              {/* Clean unboxed metadata row */}
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                <span className="tabular-nums">{formatMileage(lastSubmitted.mileage_km)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{result.engine_cc.toLocaleString('en-US')} cc</span>
                <span aria-hidden="true">·</span>
                <span>{lastSubmitted.fuel_type}</span>
                <span aria-hidden="true">·</span>
                <span>{lastSubmitted.transmission}</span>
                <span aria-hidden="true">·</span>
                <span>{lastSubmitted.city}</span>
                <span aria-hidden="true">·</span>
                <span>{lastSubmitted.condition}</span>
                <span aria-hidden="true">·</span>
                <span>{formatOwnersLabel(lastSubmitted.owners)}</span>
              </div>

              {/* Low-High Price Range Bar */}
              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 dark:text-slate-400">Estimated range</span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {formatPkrShort(result.price_low, currency)} – {formatPkrShort(result.price_high, currency)}
                  </span>
                </div>

                <div className="relative h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible">
                  <div
                    className="absolute inset-y-0 left-0 right-0 rounded-full"
                    style={{
                      background: colors.isDark
                        ? 'linear-gradient(90deg, rgba(45,212,191,0.22) 0%, rgba(45,212,191,0.5) 50%, rgba(45,212,191,0.22) 100%)'
                        : 'linear-gradient(90deg, rgba(13,148,136,0.18) 0%, rgba(13,148,136,0.42) 50%, rgba(13,148,136,0.18) 100%)',
                    }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-5 w-5 rounded-full bg-teal-600 dark:bg-teal-400 border-2 border-white dark:border-slate-900 shadow-sm"
                    style={{ left: `${rangePositionPct}%` }}
                    title={`Predicted: ${formatPkrFull(result.predicted_price, currency)}`}
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-3 text-xs tabular-nums">
                  <div className="text-left">
                    <div className="text-slate-400 dark:text-slate-500">Low</div>
                    <div className="font-mono font-medium text-slate-700 dark:text-slate-200">
                      {formatPkrFull(result.price_low, currency)}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-teal-700 dark:text-teal-400 font-medium">Estimate</div>
                    <div className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {formatPkrShort(result.predicted_price, currency)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 dark:text-slate-500">High</div>
                    <div className="font-mono font-medium text-slate-700 dark:text-slate-200">
                      {formatPkrFull(result.price_high, currency)}
                    </div>
                  </div>
                </div>
              </div>

              {result.note && (
                <div className="mt-5 flex items-start gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span>{result.note}</span>
                </div>
              )}
            </div>

            {/* Chart 1: Price vs Model Year */}
            {sortedYearCurve.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Price vs model year
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Holding other specs constant for {lastSubmitted.brand} {lastSubmitted.model}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    Selected: {lastSubmitted.year}
                  </span>
                </div>
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sortedYearCurve} margin={{ top: 10, right: 20, left: 6, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                      <XAxis
                        dataKey="year"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tickCount={Math.min(sortedYearCurve.length, 8)}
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
                        formatter={(value: unknown) => [
                          formatPkrShort(Number(value), currency),
                          'Estimated price',
                        ]}
                      />
                      <ReferenceLine
                        x={lastSubmitted.year}
                        stroke={colors.referenceLine}
                        strokeDasharray="4 4"
                      />
                      <Line
                        type="monotone"
                        dataKey="price"
                        stroke={colors.primary}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: colors.primary, strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: colors.primary }}
                      />
                      <ReferenceDot
                        x={lastSubmitted.year}
                        y={result.predicted_price}
                        r={6}
                        fill={colors.referenceLine}
                        stroke={colors.tooltipBg}
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Chart 2: Price vs Mileage */}
            {sortedMileageCurve.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Price vs mileage
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Depreciation trend across odometer readings
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    Selected: {formatMileage(lastSubmitted.mileage_km)}
                  </span>
                </div>
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sortedMileageCurve} margin={{ top: 10, right: 20, left: 6, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                      <XAxis
                        dataKey="mileage_km"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tickFormatter={formatMileageAxis}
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
                        labelFormatter={(label) => `Mileage: ${formatMileage(Number(label))}`}
                        formatter={(value: unknown) => [
                          formatPkrShort(Number(value), currency),
                          'Estimated price',
                        ]}
                      />
                      <ReferenceLine
                        x={lastSubmitted.mileage_km}
                        stroke={colors.referenceLine}
                        strokeDasharray="4 4"
                      />
                      <Line
                        type="monotone"
                        dataKey="price"
                        stroke={colors.primary}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: colors.primary, strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: colors.primary }}
                      />
                      <ReferenceDot
                        x={lastSubmitted.mileage_km}
                        y={result.predicted_price}
                        r={6}
                        fill={colors.referenceLine}
                        stroke={colors.tooltipBg}
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Chart 3: Price by Condition */}
            {result.condition_compare?.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Price by condition
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Estimated valuation across vehicle condition tiers
                    </p>
                  </div>
                  <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    Highlighted: {lastSubmitted.condition}
                  </span>
                </div>
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.condition_compare} margin={{ top: 10, right: 20, left: 6, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                      <XAxis
                        dataKey="condition"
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
                        cursor={{ fill: colors.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                        contentStyle={{
                          backgroundColor: colors.tooltipBg,
                          borderColor: colors.tooltipBorder,
                          borderRadius: '8px',
                          color: colors.tooltipText,
                          fontSize: '12px',
                        }}
                        formatter={(value: unknown) => [
                          formatPkrShort(Number(value), currency),
                          'Estimated price',
                        ]}
                      />
                      <Bar dataKey="price" radius={[6, 6, 0, 0]} maxBarSize={56}>
                        {result.condition_compare.map((entry) => {
                          const isSelected =
                            entry.condition.toLowerCase() === lastSubmitted.condition.toLowerCase();
                          return (
                            <Cell
                              key={entry.condition}
                              fill={isSelected ? colors.primaryFill : colors.mutedBar}
                            />
                          );
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
