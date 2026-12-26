import { KeyRound, RefreshCw, ServerCrash } from 'lucide-react';

interface SetupScreenProps {
  reason?: string;
  code?: 'N8N_BASE_URL_MISSING' | 'N8N_BASE_URL_INVALID';
  checking: boolean;
  onRecheck: () => void;
}

const REQUIRED_ROUTES = [
  { method: 'GET', path: '/car-options', desc: 'Vehicle catalog, cities, conditions, and owners' },
  { method: 'GET', path: '/car-stats', desc: 'Market aggregations, metrics, and scatter points' },
  { method: 'GET', path: '/car-health', desc: 'Service availability and active model name' },
  { method: 'POST', path: '/car-predict', desc: 'Price estimate, range, and sensitivity curves' },
];

export function SetupScreen({ reason, code, checking, onRecheck }: SetupScreenProps) {
  const isInvalid = code === 'N8N_BASE_URL_INVALID';

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-10">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
            {isInvalid ? <ServerCrash className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {isInvalid ? 'Invalid N8N_BASE_URL configured' : 'Connect your n8n webhook URL'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {reason ||
                'GaariValue reads live data from your n8n webhooks through the server proxy. Add the N8N_BASE_URL secret to start estimating prices and exploring market data.'}
            </p>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Setup steps</h3>
            <ol className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
              <li>Open the Secrets panel in your workspace settings.</li>
              <li>
                Add a new secret named{' '}
                <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-900 dark:text-slate-100">
                  N8N_BASE_URL
                </code>
                .
              </li>
              <li>
                Set the value to your base webhook URL without a trailing slash, for example:{' '}
                <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-900 dark:text-slate-100 break-all">
                  https://myname.app.n8n.cloud/webhook
                </code>
                .
              </li>
              <li>Save the secret and restart the app server if prompted, then click Check connection below.</li>
            </ol>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Expected webhook routes</h3>
            <div className="mt-2.5 divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
              {REQUIRED_ROUTES.map((route) => (
                <div
                  key={route.path}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-2.5 bg-slate-50/70 dark:bg-slate-950/40"
                >
                  <div className="flex items-center gap-2.5 font-mono text-xs">
                    <span className="font-semibold text-teal-700 dark:text-teal-400 w-10 shrink-0">
                      {route.method}
                    </span>
                    <span className="text-slate-900 dark:text-slate-100">{route.path}</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{route.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onRecheck}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : 'Check connection'}
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Your saved prediction history remains available in the History tab.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
