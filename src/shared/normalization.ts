import { CarrierCode, DecisionStatus } from './types';

export interface CarrierNormalizationConfig {
  rawStatusPaths?: string[];
  declinedSignals?: Array<string | number | boolean>;
  needsMoreInfoSignals?: Array<string | number | boolean>;
  requiredFieldPaths?: string[];
  decisionMap?: Record<string, DecisionStatus>;
  quoteIdPath?: string;
  policyIdPath?: string;
  eAppPath?: string;
}

export interface NormalizationResult {
  decision: DecisionStatus;
  requiredFields: { field: string; reason?: string }[];
  requiredFieldsRaw?: unknown[];
  quoteId?: string;
  policyId?: string;
  eAppUrl?: string;
}

const DEFAULT_REQUIRED_FIELD_PATHS = ['requiredFields', 'requiredRequirements', 'requiredFieldsList', 'requiredInfo'];

const CARRIER_CONFIGS: Record<string, CarrierNormalizationConfig> = {
  INSTABRAIN: {
    rawStatusPaths: ['status'],
    declinedSignals: [true, 'declined', 'decline', 'rejected', 'no offer'],
    needsMoreInfoSignals: ['needs_more_info', 'needs more info', 'pending', 'incomplete', 'awaiting_underwriting'],
    requiredFieldPaths: ['requiredFields', 'requiredFieldList'],
    decisionMap: {
      approved: 'APPROVED',
      issued: 'APPROVED',
      pending: 'PENDING',
      review: 'NEEDS_MORE_INFO',
      needs_more_info: 'NEEDS_MORE_INFO',
      declined: 'DECLINED',
      rejected: 'DECLINED',
      notfound: 'ERROR',
    },
    quoteIdPath: 'quoteResponseId',
    policyIdPath: 'applicationId',
    eAppPath: 'eAppUrl',
  },
  ETHOS: {
    rawStatusPaths: ['decision', 'status'],
    declinedSignals: ['declined', 'rejected', 'not acceptable', 'not_acceptable'],
    needsMoreInfoSignals: ['needs_more_info', 'missing_info', 'pending', 'incomplete', 'requirements'],
    requiredFieldPaths: ['missingFields', 'requiredFields', 'requirements'],
    decisionMap: {
      approve: 'APPROVED',
      approved: 'APPROVED',
      issued: 'APPROVED',
      pending: 'PENDING',
      in_review: 'NEEDS_MORE_INFO',
      review: 'NEEDS_MORE_INFO',
      requires_info: 'NEEDS_MORE_INFO',
      declined: 'DECLINED',
      rejected: 'DECLINED',
      error: 'ERROR',
    },
    quoteIdPath: 'quoteId',
    policyIdPath: 'applicationId',
    eAppPath: 'quoteUrl',
  },
  CHUBB: {
    rawStatusPaths: ['decision', 'status'],
    declinedSignals: ['declined', 'rejected', 'not offered', 'not-offered'],
    needsMoreInfoSignals: ['needs_more_info', 'requirements', 'missing', 'review', 'pending'],
    requiredFieldPaths: ['missingRequirements', 'missingRequirementsList'],
    decisionMap: {
      approved: 'APPROVED',
      issued: 'APPROVED',
      pending: 'PENDING',
      review: 'NEEDS_MORE_INFO',
      needs_more_info: 'NEEDS_MORE_INFO',
      declined: 'DECLINED',
      rejected: 'DECLINED',
      error: 'ERROR',
    },
    quoteIdPath: 'quoteId',
    policyIdPath: 'applicationId',
    eAppPath: 'quoteUrl',
  },
  COREBRIDGE: {
    rawStatusPaths: ['decision', 'status'],
    declinedSignals: ['declined', 'rejected', 'not offered', 'not-offered'],
    needsMoreInfoSignals: ['needs_more_info', 'requirements', 'missing', 'pending', 'review'],
    requiredFieldPaths: ['missingFields', 'requiredFields'],
    decisionMap: {
      approve: 'APPROVED',
      approved: 'APPROVED',
      issued: 'APPROVED',
      pending: 'PENDING',
      pending_documents: 'NEEDS_MORE_INFO',
      review: 'NEEDS_MORE_INFO',
      needs_more_info: 'NEEDS_MORE_INFO',
      declined: 'DECLINED',
      rejected: 'DECLINED',
    },
    quoteIdPath: 'quoteId',
    policyIdPath: 'applicationId',
    eAppPath: 'eAppUrl',
  },
  PORTAL_FALLBACK: {
    rawStatusPaths: [],
    declinedSignals: [],
    needsMoreInfoSignals: [],
    requiredFieldPaths: [],
    decisionMap: {},
    quoteIdPath: 'quoteId',
    policyIdPath: 'policyId',
    eAppPath: 'eAppUrl',
  },
};

function stringifyValue(value: unknown): string {
  if (typeof value === 'string') return value.toLowerCase().trim();
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  if (value === null || value === undefined) return '';
  return JSON.stringify(value).toLowerCase();
}

function readPathValue(data: unknown, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = data;

  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in (current as Record<string, unknown>))) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }

  return current;
}

function firstStatus(raw: Record<string, unknown>, paths: string[]): string {
  for (const path of paths) {
    const value = readPathValue(raw, path);
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value);
    }
  }
  return '';
}

function firstRequired(raw: Record<string, unknown>, paths: string[]): Array<{ field: string; reason?: string }> {
  for (const path of paths) {
    const value = readPathValue(raw, path);
    if (Array.isArray(value)) {
      return value
        .map((entry) => {
          if (typeof entry === 'string') return { field: entry };
          if (entry && typeof entry === 'object') {
            const obj = entry as Record<string, unknown>;
            const field = (obj.field as string) || (obj.code as string) || String(obj.id ?? '');
            const reason = (obj.message as string) || (obj.reason as string);
            if (!field) return null;
            return { field, reason };
          }
          return null;
        })
        .filter((entry): entry is { field: string; reason?: string } => Boolean(entry));
    }
    if (value && typeof value === 'object') {
      const object = value as Record<string, unknown>;
      const keys = Object.keys(object).filter((k) => !!object[k]);
      if (keys.length === 0) continue;
      return keys.map((key) => ({ field: key, reason: String(object[key]) }));
    }
  }
  return [];
}

export function normalizeCarrierResponse(
  carrier: CarrierCode,
  response: unknown,
  fallbackDecision: DecisionStatus = 'ERROR',
): NormalizationResult {
  const config = CARRIER_CONFIGS[carrier] ?? CARRIER_CONFIGS.PORTAL_FALLBACK;
  const raw = (response ?? {}) as Record<string, unknown>;

  if (carrier === 'PORTAL_FALLBACK') {
    return { decision: 'NOT_SUPPORTED', requiredFields: [] };
  }

  if (carrier === 'INSTABRAIN') {
    const explicitDecline = readPathValue(raw, 'isDeclined');
    if (explicitDecline === true) {
      return {
        decision: 'DECLINED',
        requiredFields: firstRequired(raw, config.requiredFieldPaths ?? DEFAULT_REQUIRED_FIELD_PATHS),
        quoteId: normalizeValue(readPathValue(raw, config.quoteIdPath ?? '')),
        policyId: normalizeValue(readPathValue(raw, config.policyIdPath ?? '')),
        eAppUrl: (readPathValue(raw, config.eAppPath ?? '') as string) || undefined,
      };
    }
  }

  const statusValue = firstStatus(raw, config.rawStatusPaths ?? []);
  const normalizedStatus = stringifyValue(statusValue);
  const reasonSignals = statusValue ? stringifyValue(statusValue) : '';
  const requiredFields = firstRequired(raw, config.requiredFieldPaths ?? DEFAULT_REQUIRED_FIELD_PATHS);
  const requiredFieldsRaw = getRawRequiredFields(raw, config.requiredFieldPaths ?? DEFAULT_REQUIRED_FIELD_PATHS);

  for (const s of config.declinedSignals ?? []) {
    if (reasonSignals.includes(String(s).toLowerCase())) {
      return {
        decision: 'DECLINED',
        requiredFields,
        requiredFieldsRaw,
        quoteId: normalizeValue(readPathValue(raw, config.quoteIdPath ?? '')),
        policyId: normalizeValue(readPathValue(raw, config.policyIdPath ?? '')),
        eAppUrl: readPathData(raw, config.eAppPath ?? '') as string | undefined,
      };
    }
  }

  const quoteId = normalizeValue(readPathValue(raw, config.quoteIdPath ?? ''));
  const policyId = normalizeValue(readPathValue(raw, config.policyIdPath ?? ''));
  const eAppUrl = normalizeValue(readPathValue(raw, config.eAppPath ?? ''));

  if (requiredFields.length > 0) {
    return {
      decision: 'NEEDS_MORE_INFO',
      requiredFields,
      requiredFieldsRaw,
      quoteId,
      policyId,
      eAppUrl,
    };
  }

  const mappedDecision = config.decisionMap?.[normalizedStatus as keyof typeof config.decisionMap];
  if (mappedDecision) {
    return { decision: mappedDecision, requiredFields, quoteId, policyId, eAppUrl };
  }

  for (const signal of config.needsMoreInfoSignals ?? []) {
    if (reasonSignals.includes(String(signal).toLowerCase())) {
      return { decision: 'NEEDS_MORE_INFO', requiredFields, quoteId, policyId, eAppUrl };
    }
  }

  return {
    decision: fallbackDecision,
    requiredFields,
    requiredFieldsRaw,
    quoteId,
    policyId,
    eAppUrl,
  };
}

function normalizeValue(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const result = stringifyValue(value);
  return result === '' ? undefined : result;
}

function readPathData(data: unknown, path: string): string | undefined {
  if (!path) return undefined;
  return normalizeValue(readPathValue(data, path));
}

export function normalizeCarrierResponseFields(
  carrier: CarrierCode,
  response: unknown,
): { requiredFields: { field: string; reason?: string }[]; requiredFieldsRaw?: unknown[] } {
  const config = CARRIER_CONFIGS[carrier] ?? CARRIER_CONFIGS.PORTAL_FALLBACK;
  const raw = (response ?? {}) as Record<string, unknown>;
  return {
    requiredFields: firstRequired(raw, config.requiredFieldPaths ?? DEFAULT_REQUIRED_FIELD_PATHS),
    requiredFieldsRaw: getRawRequiredFields(raw, config.requiredFieldPaths ?? DEFAULT_REQUIRED_FIELD_PATHS),
  };
}

function getRawRequiredFields(raw: Record<string, unknown>, paths: string[]): unknown[] {
  for (const path of paths) {
    const value = readPathValue(raw, path);
    if (Array.isArray(value)) {
      return value;
    }
  }

  const fallback = readPathValue(raw, 'requiredRequirements') as unknown;
  return Array.isArray(fallback) ? fallback : [];
}

export function deriveCarrierDecision(carrier: CarrierCode, response: unknown): DecisionStatus {
  return normalizeCarrierResponse(carrier, response).decision;
}

export interface ParsedMarkdownMapping {
  carrier: string;
  rawStatusPaths: string[];
  requiredFieldPaths: string[];
  quoteIdCandidates: string[];
  policyIdCandidates: string[];
  eAppCandidates: string[];
}

export function parseResponseMappingMarkdown(markdown: string): ParsedMarkdownMapping[] {
  const lines = markdown.split(/\r?\n/);
  const tableStart = lines.findIndex((line) => line.includes('| Carrier |')); // header line
  if (tableStart < 0) return [];

  const rows = lines
    .slice(tableStart + 2)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|') && line.endsWith('|'));

  return rows
    .map((line) => {
      const cols = line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
      if (cols.length < 7) return null;
      const [carrier, rawStatus, declined, quoteId, policyId, eApp, required] = cols;
      if (!carrier) return null;

      return {
        carrier,
        rawStatusPaths: rawStatus
          .split(',')
          .map((token) => token.trim())
          .filter(Boolean),
        requiredFieldPaths: required
          .split(',')
          .map((token) => token.trim())
          .filter(Boolean),
        quoteIdCandidates: quoteId
          .split(',')
          .map((token) => token.trim())
          .filter(Boolean),
        policyIdCandidates: policyId
          .split(',')
          .map((token) => token.trim())
          .filter(Boolean),
        eAppCandidates: eApp
          .split(',')
          .map((token) => token.trim())
          .filter(Boolean),
      };
    })
    .filter((row): row is ParsedMarkdownMapping => Boolean(row));
}

export function buildConfigFromMarkdown(markdown: string): Record<string, CarrierNormalizationConfig> {
  const rows = parseResponseMappingMarkdown(markdown);
  const merged: Record<string, CarrierNormalizationConfig> = {
    ...CARRIER_CONFIGS,
  };

  for (const row of rows) {
    const carrierKey = row.carrier.trim();
    const existing = merged[carrierKey] ?? {};
    merged[carrierKey] = {
      ...existing,
      rawStatusPaths: row.rawStatusPaths.length ? row.rawStatusPaths : existing.rawStatusPaths,
      requiredFieldPaths: row.requiredFieldPaths.length
        ? row.requiredFieldPaths
        : existing.requiredFieldPaths,
      quoteIdPath: row.quoteIdCandidates[0] || existing.quoteIdPath,
      policyIdPath: row.policyIdCandidates[0] || existing.policyIdPath,
      eAppPath: row.eAppCandidates[0] || existing.eAppPath,
    };
  }

  return merged;
}
