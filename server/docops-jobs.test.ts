import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateNextRun, parseDocOpsCheckEnvelope, runDocOpsCheck } from './docops-jobs';

function resultPayload(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: {
      status: 'succeeded',
      strict: true,
      started_at: '2026-07-19T13:00:00Z',
      completed_at: '2026-07-19T13:00:01Z',
      duration_ms: 1000,
      summary: { check_count: 1, failure_count: 0, warning_count: 1 },
      checks: [{
        name: 'docops: example',
        passed: true,
        findings: [{ severity: 'warn', message: 'accepted debt', path: 'plans/example.md', line: 4 }]
      }],
      mutations: {
        files_changed: [],
        source_writes: false,
        evidence_writes: false,
        database_writes: false,
        git_writes: false,
        github_writes: false
      },
      ...overrides
    }
  };
}

test('cron calculation uses the configured timezone', () => {
  const next = calculateNextRun('0 8 * * *', 'America/Chicago', new Date('2026-07-19T12:00:00Z'));
  assert.equal(next, '2026-07-19T13:00:00.000Z');
});

test('DocOps adapter validates and normalizes a read-only response', async () => {
  let requestedUrl = '';
  const result = await runDocOpsCheck(true, {
    apiBase: 'http://mcqueeny.test/api/',
    fetchImpl: async input => {
      requestedUrl = String(input);
      return new Response(JSON.stringify(resultPayload()), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    }
  });

  assert.equal(requestedUrl, 'http://mcqueeny.test/api/agents/docops-check?strict=true');
  assert.equal(result.status, 'succeeded');
  assert.deepEqual(result.summary, { checkCount: 1, failureCount: 0, warningCount: 1 });
  assert.equal(result.checks[0].findings[0].path, 'plans/example.md');
});

test('DocOps adapter rejects any upstream mutation evidence', () => {
  const payload = resultPayload({
    mutations: {
      files_changed: ['schemas/api_endpoints.md'],
      source_writes: true,
      evidence_writes: false,
      database_writes: false,
      git_writes: false,
      github_writes: false
    }
  });
  assert.throws(() => parseDocOpsCheckEnvelope(payload), /empty file mutation set/);
});
