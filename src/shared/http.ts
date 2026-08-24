export interface HttpRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15000;

function buildQueryString(query?: Record<string, string>): string {
  if (!query || Object.keys(query).length === 0) return '';
  const params = new URLSearchParams(query);
  const q = params.toString();
  return q.length > 0 ? `?${q}` : '';
}

export async function httpRequest<T>(url: string, options: HttpRequestOptions): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const finalUrl = `${url}${buildQueryString(options.query)}`;

  try {
    const res = await fetch(finalUrl, {
      method: options.method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await res.json().catch(() => ({})) : await res.text();

    if (!res.ok) {
      const message = isJson && typeof payload === 'object'
        ? JSON.stringify(payload)
        : String(payload);
      throw new Error(`HTTP ${res.status}: ${message}`);
    }

    return payload as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function retry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= retries) {
        throw error;
      }
      const delay = Math.min(1000 * Math.pow(2, attempt), 8000);
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

export function normalizeDecision(raw: string): 'APPROVED' | 'DECLINED' | 'PENDING' | 'NEEDS_MORE_INFO' {
  const value = raw?.toLowerCase() ?? '';
  if (value.includes('approve') || value.includes('issued') || value.includes('issued')) return 'APPROVED';
  if (value.includes('declin') || value.includes('non') && value.includes('qual')) return 'DECLINED';
  if (value.includes('need') || value.includes('pending') || value.includes('review')) return 'NEEDS_MORE_INFO';
  return 'PENDING';
}
