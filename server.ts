import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPSTREAM_TIMEOUT_MS = 120_000;
const MAX_BODY_SIZE = '64kb';

interface ResolvedBaseUrl {
  ok: true;
  baseUrl: string;
}

interface MissingBaseUrl {
  ok: false;
  code: 'N8N_BASE_URL_MISSING' | 'N8N_BASE_URL_INVALID';
  detail: string;
}

function getValidatedBaseUrl(): ResolvedBaseUrl | MissingBaseUrl {
  const raw = (process.env.N8N_BASE_URL || '').trim();
  if (!raw || raw === 'MY_N8N_BASE_URL') {
    return {
      ok: false,
      code: 'N8N_BASE_URL_MISSING',
      detail: 'N8N_BASE_URL is not configured. Add it in Secrets to connect to your n8n webhooks.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      ok: false,
      code: 'N8N_BASE_URL_INVALID',
      detail: 'N8N_BASE_URL is not a valid URL. Check your Secrets configuration.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      code: 'N8N_BASE_URL_INVALID',
      detail: 'N8N_BASE_URL must use https:// or http:// protocol.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    return {
      ok: false,
      code: 'N8N_BASE_URL_INVALID',
      detail: 'N8N_BASE_URL points to a restricted host.',
    };
  }

  const normalized = raw.replace(/\/+$/, '');
  return { ok: true, baseUrl: normalized };
}

interface PredictPayload {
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

interface ValidationErrorItem {
  loc: string[];
  msg: string;
  type: string;
}

function validatePredictBody(body: unknown): { ok: true; data: PredictPayload } | { ok: false; detail: ValidationErrorItem[] } {
  const errors: ValidationErrorItem[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      detail: [{ loc: ['body'], msg: 'Request body must be a JSON object.', type: 'type_error' }],
    };
  }

  const obj = body as Record<string, unknown>;

  const requireString = (field: keyof PredictPayload): string => {
    const val = obj[field];
    if (typeof val !== 'string' || val.trim().length === 0) {
      errors.push({ loc: ['body', field], msg: `${field} must be a non-empty string.`, type: 'value_error' });
      return '';
    }
    if (val.length > 100) {
      errors.push({ loc: ['body', field], msg: `${field} is too long.`, type: 'value_error' });
      return '';
    }
    return val.trim();
  };

  const requireInt = (field: keyof PredictPayload, min: number, max: number): number => {
    const raw = obj[field];
    const num = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      errors.push({ loc: ['body', field], msg: `${field} must be an integer.`, type: 'type_error' });
      return 0;
    }
    if (num < min || num > max) {
      errors.push({ loc: ['body', field], msg: `${field} must be between ${min} and ${max}.`, type: 'value_error' });
      return 0;
    }
    return num;
  };

  const brand = requireString('brand');
  const model = requireString('model');
  const year = requireInt('year', 1970, 2035);
  const mileage_km = requireInt('mileage_km', 0, 2_000_000);
  const fuel_type = requireString('fuel_type');
  const transmission = requireString('transmission');
  const city = requireString('city');
  const condition = requireString('condition');
  const owners = requireInt('owners', 1, 20);

  if (errors.length > 0) {
    return { ok: false, detail: errors };
  }

  return {
    ok: true,
    data: {
      brand,
      model,
      year,
      mileage_km,
      fuel_type,
      transmission,
      city,
      condition,
      owners,
    },
  };
}

async function proxyToN8n(
  _req: Request,
  res: Response,
  webhookPath: string,
  method: 'GET' | 'POST',
  body?: unknown,
): Promise<void> {
  const baseCheck = getValidatedBaseUrl();
  if (!baseCheck.ok) {
    res.status(503).json({ detail: baseCheck.detail, code: baseCheck.code });
    return;
  }

  const targetUrl = `${baseCheck.baseUrl}${webhookPath}`;
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, UPSTREAM_TIMEOUT_MS);

  // In Node 18+/22+, req 'close' fires immediately after the POST body finishes reading;
  // listen on res 'close' instead to detect actual premature client disconnects.
  const onClientClose = () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  };
  res.on('close', onClientClose);

  try {
    const fetchOptions: RequestInit = {
      method,
      headers: {
        Accept: 'application/json',
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      },
      signal: controller.signal,
    };

    if (method === 'POST' && body !== undefined) {
      fetchOptions.body = JSON.stringify(body);
    }

    const upstream = await fetch(targetUrl, fetchOptions);
    const rawText = await upstream.text();

    let payload: unknown;
    if (rawText.trim().length === 0) {
      payload = upstream.ok
        ? { detail: 'Empty response received from upstream service.' }
        : { detail: `Upstream service returned HTTP ${upstream.status}.` };
    } else {
      try {
        payload = JSON.parse(rawText);
      } catch {
        const sanitized = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
        payload = {
          detail: sanitized || `Upstream service returned HTTP ${upstream.status} with non-JSON content.`,
        };
      }
    }

    if (!res.writableEnded) {
      res.status(upstream.status).json(payload);
    }
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      if (timedOut && !res.writableEnded) {
        res.status(504).json({
          detail: 'The prediction service took longer than 120 seconds to respond. Please try again in a moment.',
        });
      }
      return;
    }

    if (!res.writableEnded) {
      res.status(502).json({
        detail: 'Unable to reach the configured prediction service. Verify your webhook workflow is active.',
      });
    }
  } finally {
    clearTimeout(timeoutId);
    res.off('close', onClientClose);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: MAX_BODY_SIZE }));

  // Malformed JSON error handler
  app.use((err: unknown, _req: Request, res: Response, next: (err?: unknown) => void) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ detail: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  // Public config status (never reveals N8N_BASE_URL value)
  app.get('/api/config', (_req: Request, res: Response) => {
    const check = getValidatedBaseUrl();
    if (check.ok) {
      res.json({ configured: true });
    } else {
      res.json({ configured: false, code: check.code, detail: check.detail });
    }
  });

  app.get('/api/health', (req: Request, res: Response) => {
    void proxyToN8n(req, res, '/car-health', 'GET');
  });

  app.get('/api/options', (req: Request, res: Response) => {
    void proxyToN8n(req, res, '/car-options', 'GET');
  });

  app.get('/api/stats', (req: Request, res: Response) => {
    void proxyToN8n(req, res, '/car-stats', 'GET');
  });

  app.post('/api/predict', (req: Request, res: Response) => {
    const baseCheck = getValidatedBaseUrl();
    if (!baseCheck.ok) {
      res.status(503).json({ detail: baseCheck.detail, code: baseCheck.code });
      return;
    }

    const validated = validatePredictBody(req.body);
    if (!validated.ok) {
      res.status(422).json({ detail: validated.detail });
      return;
    }

    void proxyToN8n(req, res, '/car-predict', 'POST', validated.data);
  });

  // Catch-all for unknown /api routes
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ detail: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const configured = getValidatedBaseUrl().ok;
    console.log(`GaariValue server listening on http://localhost:${PORT} (webhook configured: ${configured})`);
  });
}

startServer().catch((err: unknown) => {
  console.error('Failed to start GaariValue server:', err);
  process.exit(1);
});
