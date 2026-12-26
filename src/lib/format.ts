const ONE_LAC = 100_000;
const ONE_CRORE = 10_000_000;

export function formatPkrShort(value: number, currency = 'PKR'): string {
  if (!Number.isFinite(value)) return `${currency} —`;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= ONE_CRORE) {
    const crores = abs / ONE_CRORE;
    return `${sign}${currency} ${crores.toFixed(crores >= 10 ? 1 : 2)} crore`;
  }
  if (abs >= ONE_LAC) {
    const lacs = abs / ONE_LAC;
    return `${sign}${currency} ${lacs.toFixed(lacs >= 100 ? 0 : 1)} lacs`;
  }
  return `${sign}${currency} ${Math.round(abs).toLocaleString('en-PK')}`;
}

export function formatPkrAxis(value: number): string {
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= ONE_CRORE) {
    const crores = abs / ONE_CRORE;
    return `${sign}${crores.toFixed(crores >= 10 ? 0 : 1)}Cr`;
  }
  if (abs >= ONE_LAC) {
    const lacs = abs / ONE_LAC;
    return `${sign}${lacs.toFixed(lacs >= 10 ? 0 : 1)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatPkrFull(value: number, currency = 'PKR'): string {
  if (!Number.isFinite(value)) return `${currency} —`;
  return `${currency} ${Math.round(value).toLocaleString('en-US')}`;
}

export function formatMileage(km: number): string {
  if (!Number.isFinite(km)) return '—';
  return `${Math.round(km).toLocaleString('en-US')} km`;
}

export function formatMileageAxis(km: number): string {
  if (!Number.isFinite(km)) return '';
  if (km >= 1_000) {
    return `${Math.round(km / 1_000)}k`;
  }
  return `${Math.round(km)}`;
}

const FEATURE_LABELS: Record<string, string> = {
  brand: 'Brand',
  model: 'Model',
  year: 'Model Year',
  model_year: 'Model Year',
  age: 'Vehicle Age',
  car_age: 'Vehicle Age',
  mileage_km: 'Mileage (km)',
  mileage: 'Mileage',
  engine_cc: 'Engine Size (cc)',
  engine: 'Engine Size',
  fuel_type: 'Fuel Type',
  fuel: 'Fuel Type',
  transmission: 'Transmission',
  city: 'Registration City',
  condition: 'Condition',
  owners: 'Previous Owners',
  num_owners: 'Previous Owners',
  owner_count: 'Previous Owners',
};

export function formatFeatureLabel(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (FEATURE_LABELS[key]) {
    return FEATURE_LABELS[key];
  }
  // Handle one-hot encoded names like "brand_Toyota" or "cat__fuel_type_Petrol"
  const cleaned = raw.replace(/^(num__|cat__|remainder__)/i, '');
  if (FEATURE_LABELS[cleaned.toLowerCase()]) {
    return FEATURE_LABELS[cleaned.toLowerCase()];
  }
  return cleaned
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function parseApiError(payload: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!payload || typeof payload !== 'object') {
    return fallback;
  }
  const obj = payload as Record<string, unknown>;
  const detail = obj.detail;

  if (typeof detail === 'string' && detail.trim().length > 0) {
    return detail.trim();
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const err = item as Record<string, unknown>;
          const msg = typeof err.msg === 'string' ? err.msg : typeof err.message === 'string' ? err.message : '';
          const loc = Array.isArray(err.loc)
            ? err.loc.filter((part) => part !== 'body').join('.')
            : '';
          if (loc && msg) return `${loc}: ${msg}`;
          if (msg) return msg;
        }
        return '';
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(' · ');
    }
  }

  if (typeof obj.error === 'string' && obj.error.trim().length > 0) {
    return obj.error.trim();
  }
  if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
    return obj.message.trim();
  }
  return fallback;
}

export function csvCell(value: string | number | null | undefined): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Prevent CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatOwnersLabel(owners: number): string {
  if (owners === 1) return '1st Owner';
  if (owners === 2) return '2nd Owner';
  if (owners === 3) return '3rd Owner';
  return `${owners}th Owner`;
}
