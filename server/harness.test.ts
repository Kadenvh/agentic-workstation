import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { HarnessAdapter } from './harness';
import { PathAccessError, resolveExistingPathWithinRoot, resolveWritablePathWithinRoot } from './paths';
import { StaleDiffError, applyReviewedDiff } from './review';

function fixture(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docops-harness-'));
  fs.mkdirSync(path.join(root, 'ui', 'public', 'ops'), { recursive: true });
  fs.mkdirSync(path.join(root, 'plans'), { recursive: true });
  fs.mkdirSync(path.join(root, 'reports', 'crew-runs', 'doc-curator'), { recursive: true });
  fs.mkdirSync(path.join(root, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(root, 'plans', 'active.md'), '# Active plan\n', 'utf-8');
  fs.writeFileSync(path.join(root, '.env'), 'TOKEN=secret\n', 'utf-8');
  fs.writeFileSync(path.join(root, '.claude', 'settings.json'), '{}\n', 'utf-8');
  fs.writeFileSync(path.join(root, 'video.mp4'), Buffer.from([0, 1, 2, 3]));
  const runId = 'crew-20260716T000000Z-doc-curator-test';
  fs.writeFileSync(
    path.join(root, 'reports', 'crew-runs', 'doc-curator', `${runId}.json`),
    JSON.stringify({
      schema_version: 1,
      run_id: runId,
      worker_id: 'doc-curator',
      mode: 'curation-audit',
      runtime: 'docops-local',
      status: 'succeeded',
      started_at: '2026-07-16T00:00:00Z',
      completed_at: '2026-07-16T00:00:05Z',
      summary: 'Prepared one candidate truth surface; no files changed.',
      recommendation: 'operator-review',
      candidate_truth_surfaces: ['schemas/example.md'],
      notes: ['Evidence is generated output.'],
      evidence: [
        { kind: 'report', path: `reports/crew-runs/doc-curator/${runId}.md` }
      ],
      mutations: { files_changed: [], git_writes: false, github_writes: false },
      validation: ['python tools\\docops.py check'],
      report: { promotion_needs: [], missions_candidates: [] }
    }),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(root, 'reports', 'crew-runs', 'doc-curator', `${runId}.request.json`),
    JSON.stringify({
      schema_version: 1,
      run_id: runId,
      worker_id: 'doc-curator',
      requested_by: 'ops-console',
      requested_at: '2026-07-16T00:00:00Z',
      mission_id: 'DOCOPS-TEST',
      inputs: { paths: ['schemas/'] },
      constraints: { allow_repo_writes: false }
    }),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(root, 'reports', 'crew-runs', 'doc-curator', `${runId}.md`),
    '# Doc-curator evidence\n\nNo files changed.\n',
    'utf-8'
  );
  fs.writeFileSync(
    path.join(root, 'ui', 'public', 'ops', 'missions.json'),
    JSON.stringify({
      schema_version: 1,
      generated_at: '2026-07-16T00:00:00Z',
      generator: 'tools/docops/mission_feed.py',
      stages: [
        { id: 'todo', label: 'To-do' },
        { id: 'active', label: 'Active' },
        { id: 'review', label: 'Review' },
        { id: 'done', label: 'Done' }
      ],
      missions: [{ id: 'M-1', stage: 'active' }],
      crew: [{
        id: 'doc-curator',
        display_name: 'doc-curator',
        role: 'fixer',
        last_result: {
          run_id: runId,
          status: 'succeeded',
          recommendation: 'operator-review',
          path: `reports/crew-runs/doc-curator/${runId}.json`,
          report_path: `reports/crew-runs/doc-curator/${runId}.md`
        }
      }],
      summary: { mission_count: 1, crew_count: 1 }
    }),
    'utf-8'
  );
  return root;
}

test('path helpers reject traversal and permit bounded writes', () => {
  const root = fixture();
  try {
    assert.throws(
      () => resolveExistingPathWithinRoot(root, '../outside.txt'),
      (error: unknown) => error instanceof PathAccessError && error.statusCode === 403
    );
    const writable = resolveWritablePathWithinRoot(root, 'plans/new.md');
    assert.equal(writable, path.join(fs.realpathSync(root), 'plans', 'new.md'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('adapter validates mission state and exposes sorted read-only files', () => {
  const root = fixture();
  try {
    const adapter = new HarnessAdapter(root);
    const status = adapter.getStatus();
    assert.equal(status.connected, true);
    assert.equal(status.readOnly, true);
    assert.equal(adapter.readMissionBoard().missions.length, 1);
    assert.deepEqual(adapter.listFiles('').map(entry => entry.name), ['plans', 'reports', 'ui']);
    assert.deepEqual(adapter.listFiles('plans').map(entry => entry.path), ['plans/active.md']);
    assert.equal(adapter.readFile('plans/active.md').content, '# Active plan\n');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('adapter never exposes secrets or files outside its root', () => {
  const root = fixture();
  try {
    const adapter = new HarnessAdapter(root);
    assert.throws(() => adapter.readFile('.env'), PathAccessError);
    assert.throws(() => adapter.readFile('../outside.txt'), PathAccessError);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('adapter projects validated Crew evidence without mutation authority', () => {
  const root = fixture();
  try {
    const adapter = new HarnessAdapter(root);
    const reviews = adapter.listCrewReviews();
    assert.equal(reviews.length, 1);
    assert.equal(reviews[0].workerId, 'doc-curator');
    assert.equal(reviews[0].recommendation, 'operator-review');
    assert.equal(reviews[0].candidateCount, 1);
    assert.equal(reviews[0].filesChanged, 0);
    assert.equal(reviews[0].mutationProposal, false);

    const detail = adapter.readCrewReview('doc-curator', reviews[0].runId);
    assert.deepEqual(detail.candidateTruthSurfaces, ['schemas/example.md']);
    assert.equal(detail.request?.requestedBy, 'ops-console');
    assert.equal(detail.missionId, 'DOCOPS-TEST');
    assert.match(detail.reportContent || '', /No files changed/);
    assert.deepEqual(detail.mutations, { filesChanged: [], gitWrites: false, githubWrites: false });
    assert.throws(() => adapter.readCrewReview('../outside', reviews[0].runId), PathAccessError);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('writable paths reject an existing symlink that resolves outside the root', t => {
  const root = fixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'docops-outside-'));
  const outsideFile = path.join(outside, 'outside.md');
  const linkedFile = path.join(root, 'plans', 'linked.md');
  fs.writeFileSync(outsideFile, '# Outside\n', 'utf-8');

  try {
    try {
      fs.symlinkSync(outsideFile, linkedFile, 'file');
    } catch (error) {
      t.skip(`Symlink creation is unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    assert.throws(
      () => resolveWritablePathWithinRoot(root, 'plans/linked.md'),
      (error: unknown) => error instanceof PathAccessError && error.statusCode === 403
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('reviewed diffs require the exact baseline and never overwrite drift', () => {
  assert.equal(applyReviewedDiff('before\nafter\n', 'before', 'updated'), 'updated\nafter\n');
  assert.equal(applyReviewedDiff(null, '', 'new file\n'), 'new file\n');
  assert.throws(() => applyReviewedDiff('newer content\n', 'old content', 'replacement'), StaleDiffError);
  assert.throws(() => applyReviewedDiff('occupied\n', '', 'new file\n'), StaleDiffError);
  assert.throws(() => applyReviewedDiff(null, 'deleted baseline', 'replacement'), StaleDiffError);
});
