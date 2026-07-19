import { CronExpressionParser } from 'cron-parser';
import { DocOpsCheck, DocOpsCheckSummary, DocOpsFinding } from '../src/types';

const DEFAULT_API_BASE = 'http://127.0.0.1:8000/api';
const REQUEST_TIMEOUT_MS = 120_000;

interface JsonRecord {
  [key: string]: unknown;
}

export interface DocOpsCheckResult {
  status: 'succeeded' | 'failed';
  strict: boolean;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  summary: DocOpsCheckSummary;
  checks: DocOpsCheck[];
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(record: JsonRecord, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`DocOps check field ${key} is invalid`);
  return value;
}

function readCount(record: JsonRecord, key: string): number {
  const value = record[key];
  if (!Number.isInteger(value) || Number(value) < 0) throw new Error(`DocOps check field ${key} is invalid`);
  return Number(value);
}

function readChecks(value: unknown): DocOpsCheck[] {
  if (!Array.isArray(value)) throw new Error('DocOps check list is invalid');
  return value.map((item, checkIndex) => {
    if (!isRecord(item) || typeof item.name !== 'string' || typeof item.passed !== 'boolean' || !Array.isArray(item.findings)) {
      throw new Error(`DocOps check ${checkIndex} is invalid`);
    }
    const findings = item.findings.map((finding, findingIndex) => {
      if (!isRecord(finding) || (finding.severity !== 'fail' && finding.severity !== 'warn') || typeof finding.message !== 'string') {
        throw new Error(`DocOps finding ${checkIndex}:${findingIndex} is invalid`);
      }
      if (finding.path !== null && finding.path !== undefined && typeof finding.path !== 'string') {
        throw new Error(`DocOps finding path ${checkIndex}:${findingIndex} is invalid`);
      }
      if (finding.line !== null && finding.line !== undefined && !Number.isInteger(finding.line)) {
        throw new Error(`DocOps finding line ${checkIndex}:${findingIndex} is invalid`);
      }
      const severity: DocOpsFinding['severity'] = finding.severity;
      return {
        severity,
        message: finding.message,
        ...(typeof finding.path === 'string' ? { path: finding.path } : {}),
        ...(typeof finding.line === 'number' ? { line: finding.line } : {})
      };
    });
    return { name: item.name, passed: item.passed, findings };
  });
}

function assertReadOnlyMutations(value: unknown): void {
  if (!isRecord(value) || !Array.isArray(value.files_changed) || value.files_changed.length !== 0) {
    throw new Error('DocOps check did not prove an empty file mutation set');
  }
  for (const [key, field] of Object.entries(value)) {
    if (key !== 'files_changed' && field !== false) {
      throw new Error(`DocOps check mutation flag ${key} was not false`);
    }
  }
}

export function parseDocOpsCheckEnvelope(payload: unknown): DocOpsCheckResult {
  if (!isRecord(payload) || payload.success !== true || !isRecord(payload.data)) {
    const message = isRecord(payload) && typeof payload.error === 'string' ? payload.error : 'invalid response envelope';
    throw new Error(`DocOps check request failed: ${message}`);
  }

  const data = payload.data;
  if ((data.status !== 'succeeded' && data.status !== 'failed') || typeof data.strict !== 'boolean') {
    throw new Error('DocOps check status contract is invalid');
  }
  if (!isRecord(data.summary)) throw new Error('DocOps check summary is invalid');
  const summary = {
    checkCount: readCount(data.summary, 'check_count'),
    failureCount: readCount(data.summary, 'failure_count'),
    warningCount: readCount(data.summary, 'warning_count')
  };
  const checks = readChecks(data.checks);
  assertReadOnlyMutations(data.mutations);
  if (checks.length !== summary.checkCount) throw new Error('DocOps check count does not match its summary');
  if ((summary.failureCount === 0) !== (data.status === 'succeeded')) {
    throw new Error('DocOps check status does not match its failure count');
  }

  const durationMs = data.duration_ms;
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0) {
    throw new Error('DocOps check duration is invalid');
  }
  return {
    status: data.status,
    strict: data.strict,
    startedAt: readString(data, 'started_at'),
    completedAt: readString(data, 'completed_at'),
    durationMs,
    summary,
    checks
  };
}

export function calculateNextRun(cronExpression: string, timezone: string, currentDate = new Date()): string {
  return CronExpressionParser.parse(cronExpression, { currentDate, tz: timezone }).next().toDate().toISOString();
}

export async function runDocOpsCheck(
  strict: boolean,
  options: { apiBase?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {}
): Promise<DocOpsCheckResult> {
  const apiBase = (options.apiBase || process.env.MCQUEENYML_API_URL || DEFAULT_API_BASE).replace(/\/+$/, '');
  const endpoint = new URL(`${apiBase}/agents/docops-check`);
  endpoint.searchParams.set('strict', String(strict));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || REQUEST_TIMEOUT_MS);
  try {
    const response = await (options.fetchImpl || fetch)(endpoint, {
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) throw new Error('DocOps check endpoint returned non-JSON content');
    const payload: unknown = await response.json();
    if (!response.ok) {
      const message = isRecord(payload) && typeof payload.error === 'string' ? payload.error : `HTTP ${response.status}`;
      throw new Error(`DocOps check endpoint failed: ${message}`);
    }
    return parseDocOpsCheckEnvelope(payload);
  } finally {
    clearTimeout(timeout);
  }
}
