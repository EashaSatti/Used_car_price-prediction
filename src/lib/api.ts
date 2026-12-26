import type {
  ConfigResponse,
  HealthResponse,
  OptionsResponse,
  PredictRequest,
  PredictResponse,
  StatsResponse,
} from '../types/api';
import { parseApiError } from './format';

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  let data: unknown = null;
  const text = await response.text();
  if (text.trim().length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text.slice(0, 300) };
    }
  }

  if (!response.ok) {
    const code =
      data && typeof data === 'object' && 'code' in data && typeof (data as { code?: unknown }).code === 'string'
        ? (data as { code: string }).code
        : undefined;
    throw new ApiClientError(
      parseApiError(data, `Request failed with status ${response.status}.`),
      response.status,
      code,
    );
  }

  return data as T;
}

export function fetchConfig(): Promise<ConfigResponse> {
  return requestJson<ConfigResponse>('/api/config');
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export function fetchOptions(): Promise<OptionsResponse> {
  return requestJson<OptionsResponse>('/api/options');
}

export function fetchStats(): Promise<StatsResponse> {
  return requestJson<StatsResponse>('/api/stats');
}

export function postPredict(payload: PredictRequest): Promise<PredictResponse> {
  return requestJson<PredictResponse>('/api/predict', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
