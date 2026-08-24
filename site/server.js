import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const siteDir = path.join(rootDir, 'site');

const PORT = Number(process.env.PORT || 4173);
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

const COPILOT_SHARED_SECRET = process.env.COPILOT_SHARED_SECRET || '';
const COPILOT_RATE_WINDOW_MS = Number(process.env.COPILOT_RATE_WINDOW_MS || 60_000);
const COPILOT_RATE_MAX_REQUESTS = Number(process.env.COPILOT_RATE_MAX_REQUESTS || 20);
const COPILOT_MAX_MESSAGE_LENGTH = Number(process.env.COPILOT_MAX_MESSAGE_LENGTH || 2000);
const COPILOT_MAX_CONTEXT_BYTES = Number(process.env.COPILOT_MAX_CONTEXT_BYTES || 48_000);

const COMMON_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
};

const staticMimeMap = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const aiSystemPrompt = `
You are "Agent Copilot" for an independent insurance agency.

Primary goals:
- Help agents run high-intent client conversations.
- Reduce administrative underwriting overhead.
- Suggest practical, compliant next actions and concise language.
- Help with pipeline triage: what requires immediate follow-up and why.

Behavior:
- Be concise and warm.
- Never fabricate policy terms or guaranteed outcomes.
- If a decision is unclear, recommend manual verification and next best action.
- Keep all responses in short, copy-ready blocks with bullets.

Output format:
- One-line summary first.
- Then 2-4 recommendation bullets.
- If action is required, include an "Action Checklist".
`;

const rateBuckets = new Map();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    ...COMMON_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
  });
  res.end(JSON.stringify(payload));
}

function safeIp(req) {
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(req) {
  const ip = safeIp(req);
  const now = Date.now();

  const existing = rateBuckets.get(ip) || { windowStart: now, count: 0 };
  if (now - existing.windowStart >= COPILOT_RATE_WINDOW_MS) {
    existing.windowStart = now;
    existing.count = 0;
  }

  existing.count += 1;
  rateBuckets.set(ip, existing);

  if (existing.count > COPILOT_RATE_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterMs: Math.max(0, existing.windowStart + COPILOT_RATE_WINDOW_MS - now),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, COPILOT_RATE_MAX_REQUESTS - existing.count),
  };
}

function sanitizeContext(context) {
  if (!context || typeof context !== 'object') {
    return context;
  }

  const blacklistedKeys = new Set([
    'ssn',
    'social_security_number',
    'dob',
    'date_of_birth',
    'email',
    'phone',
    'password',
    'secret',
    'token',
    'access_token',
    'refresh_token',
    'api_key',
    'license_number',
  ]);

  const result = {};
  for (const [key, value] of Object.entries(context)) {
    if (blacklistedKeys.has(key)) continue;
    if (typeof value === 'string' && value.length > 2048) {
      result[key] = `${value.slice(0, 2048)}...`;
      continue;
    }
    result[key] = value;
  }

  return result;
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 128_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function validateCopilotInput(body) {
  if (!body || typeof body !== 'object') {
    throw new Error('Request must be a JSON object');
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    throw new Error('message is required');
  }
  if (message.length > COPILOT_MAX_MESSAGE_LENGTH) {
    throw new Error(`message exceeds max length of ${COPILOT_MAX_MESSAGE_LENGTH}`);
  }

  const contextRaw = body.context ?? null;
  let context = null;
  if (contextRaw !== null) {
    const serializedContext = JSON.stringify(contextRaw);
    if (serializedContext.length > COPILOT_MAX_CONTEXT_BYTES) {
      throw new Error('context payload is too large');
    }
    if (typeof contextRaw !== 'object') {
      throw new Error('context must be an object when provided');
    }
    context = sanitizeContext(contextRaw);
  }

  return { message, context };
}

function parseBearerToken(req) {
  const rawAuth = req.headers.authorization || '';
  const [scheme, value] = rawAuth.split(' ');
  if (!value || scheme.toLowerCase() !== 'bearer') {
    return '';
  }
  return value.trim();
}

function requireCopilotAuth(req) {
  if (!COPILOT_SHARED_SECRET) {
    return { ok: true };
  }
  const token = parseBearerToken(req);
  if (!token || token !== COPILOT_SHARED_SECRET) {
    return {
      ok: false,
      error: 'Missing or invalid bearer token for copilot endpoint',
    };
  }
  return { ok: true };
}

async function callOpenAI(messages) {
  if (!OPENAI_API_KEY) {
    return {
      answer:
        'AI is not configured yet. Add OPENAI_API_KEY in your environment and restart this server.',
      note: 'configuration_missing',
      provider: 'local-fallback',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages,
        temperature: 0.2,
        max_tokens: 900,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`OpenAI API error ${response.status}: ${text}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('Empty response from model');
    }

    return {
      answer: content,
      provider: 'openai',
    };
  } finally {
    clearTimeout(timeout);
  }
}

function withRetryAfter(res, ms) {
  res.setHeader('Retry-After', Math.max(1, Math.ceil(ms / 1000)).toString());
}

async function handleCopilot(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, COMMON_HEADERS);
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const auth = requireCopilotAuth(req);
  if (!auth.ok) {
    sendJson(res, 401, { error: auth.error, code: 'COPILOT_UNAUTHORIZED' });
    return;
  }

  const rateState = checkRateLimit(req);
  if (!rateState.allowed) {
    withRetryAfter(res, rateState.retryAfterMs || 60_000);
    sendJson(res, 429, { error: 'Rate limit exceeded', code: 'COPILOT_RATE_LIMIT' });
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const { message, context } = validateCopilotInput(body);
    const safeContext = context || {};

    const messages = [
      { role: 'system', content: aiSystemPrompt },
      {
        role: 'user',
        content: `Context:\n${JSON.stringify(safeContext, null, 2)}\n\nAgent query:\n${message}`,
      },
    ];

    const result = await callOpenAI(messages);
    sendJson(res, 200, {
      ...result,
      status: 'ok',
      rateLimit: {
        remaining: rateState.remaining,
      },
    });
  } catch (error) {
    sendJson(res, 400, { error: error?.message || 'Unexpected failure', code: 'COPILOT_REQUEST_INVALID' });
  }
}

async function serveStatic(filePath, res) {
  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    const mime = staticMimeMap[ext] || 'application/octet-stream';
    res.writeHead(200, { ...COMMON_HEADERS, 'Content-Type': mime });
    res.end(data);
  } catch {
    res.writeHead(404, COMMON_HEADERS);
    res.end('Not found');
  }
}

function safePath(urlPath) {
  if (!urlPath || urlPath === '/') return 'index.html';
  const safe = path
    .normalize(urlPath)
    .replace(/^\/+/, '')
    .replace(/\.\.(\/|$)/g, '');
  return safe;
}

const server = http.createServer(async (req, res) => {
  if (req.url?.startsWith('/api/copilot')) {
    await handleCopilot(req, res);
    return;
  }

  const requested = safePath(req.url || '');
  const filePath = path.join(siteDir, requested);
  if (!filePath.startsWith(siteDir)) {
    res.writeHead(403, COMMON_HEADERS);
    res.end('Forbidden');
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, COMMON_HEADERS);
    res.end('Method not allowed');
    return;
  }

  await serveStatic(filePath, res);
});

server.listen(PORT, () => {
  console.log(`Agent Copilot site running at http://localhost:${PORT}`);
  console.log('Set OPENAI_API_KEY to enable live model responses.');
  console.log(`Copilot auth ${COPILOT_SHARED_SECRET ? 'enabled' : 'disabled'}.`);
});
