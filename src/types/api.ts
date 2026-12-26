export type PageId = 'predict' | 'insights' | 'performance' | 'history';

export interface CarSpec {
  engine_cc: number;
  year_min: number;
  year_max: number;
  fuel_types: string[];
  transmissions: string[];
}

export interface OptionsResponse {
  catalog: Record<string, Record<string, CarSpec>>;
  cities: string[];
  conditions: string[];
  owners: number[];
}

export interface PredictRequest {
  brand: string;
  model: string;
  year: number;
  mileage_km: number;
  fuel_type: string;
  transmission: string;
  city: string;
  condition: string;
  owners: number;
}

export interface YearCurvePoint {
  year: number;
  price: number;
}

export interface MileageCurvePoint {
  mileage_km: number;
  price: number;
}

export interface ConditionComparePoint {
  condition: string;
  price: number;
}

export interface PredictResponse {
  predicted_price: number;
  price_low: number;
  price_high: number;
  currency: string;
  engine_cc: number;
  year_curve: YearCurvePoint[];
  mileage_curve: MileageCurvePoint[];
  condition_compare: ConditionComparePoint[];
  note?: string;
}

export interface ModelMetrics {
  model: string;
  mae: number;
  r2: number;
  mape: number;
  rows: number;
}

export interface FeatureImportancePoint {
  feature: string;
  importance: number;
}

export interface NamedPricePoint {
  name: string | number;
  avg_price: number;
}

export interface ActualVsPredictedPoint {
  actual: number;
  predicted: number;
}

export interface StatsResponse {
  metrics: ModelMetrics;
  feature_importance: FeatureImportancePoint[];
  by_brand: NamedPricePoint[];
  by_city: NamedPricePoint[];
  by_year: NamedPricePoint[];
  by_condition: NamedPricePoint[];
  by_fuel: NamedPricePoint[];
  actual_vs_predicted: ActualVsPredictedPoint[];
}

export interface HealthResponse {
  status: string;
  model?: string;
}

export interface ConfigResponse {
  configured: boolean;
  code?: 'N8N_BASE_URL_MISSING' | 'N8N_BASE_URL_INVALID';
  detail?: string;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  input: PredictRequest;
  result: {
    predicted_price: number;
    price_low: number;
    price_high: number;
    currency: string;
    engine_cc: number;
    note?: string;
  };
}
