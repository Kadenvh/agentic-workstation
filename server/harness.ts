import fs from 'fs';
import path from 'path';
import { PathAccessError, resolveExistingPathWithinRoot } from './paths';

const MISSION_BOARD_PATH = 'ui/public/ops/missions.json';
const MAX_TEXT_FILE_BYTES = 1024 * 1024;
const EXCLUDED_DIRECTORIES = new Set([
  '.git',
  '.venv',
  '.pytest_cache',
  '.mypy_cache',
  '__pycache__',
  '_gc_trash',
  'build',
  'coverage',
  'dist',
  'htmlcov',
  'node_modules',
  'data',
  'test_data',
  'logs'
]);
const TEXT_EXTENSIONS = new Set([
  '.c',
  '.cc',
  '.cpp',
  '.css',
  '.csv',
  '.env.example',
  '.go',
  '.h',
  '.html',
  '.ini',
  '.java',
  '.js',
  '.json',
  '.jsx',
  '.md',
  '.mjs',
  '.ps1',
  '.py',
  '.rs',
  '.sh',
  '.sql',
  '.toml',
  '.ts',
  '.tsx',
  '.txt',
  '.xml',
  '.yaml',
  '.yml'
]);
const TEXT_FILENAMES = new Set([
  '.gitignore',
  'AGENTS.md',
  'CLAUDE.md',
  'Dockerfile',
  'LICENSE',
  'Makefile',
  'PIPELINE.md',
  'README.md'
]);
const VISIBLE_DOTFILES = new Set(['.env.example', '.gitattributes', '.gitignore']);

export interface HarnessFileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  lastModified: string;
}

export interface MissionBoard {
  schema_version: number;
  generated_at: string;
  generator: string;
  stages: Array<{ id: string; label: string }>;
  missions: unknown[];
  crew: unknown[];
  helpers?: unknown[];
  runtime_contract?: unknown;
  manual_source?: unknown;
  summary: Record<string, number>;
}

interface JsonRecord {
  [key: string]: unknown;
}

export interface CrewReviewSummary {
  id: string;
  runId: string;
  workerId: string;
  displayName: string;
  role?: string;
  status: string;
  mode: string;
  runtime: string;
  recommendation: string;
  summary: string;
  startedAt?: string;
  completedAt?: string;
  missionId?: string;
  resultPath: string;
  reportPath?: string;
  filesChanged: number;
  validationCount: number;
  candidateCount: number;
  mutationProposal: false;
}

export interface CrewReviewDetail extends CrewReviewSummary {
  evidence: Array<{ kind: string; path: string }>;
  mutations: {
    filesChanged: string[];
    gitWrites: boolean;
    githubWrites: boolean;
  };
  validation: unknown[];
  candidateTruthSurfaces: string[];
  notes: string[];
  request?: {
    path: string;
    requestedBy?: string;
    requestedAt?: string;
    inputs?: unknown;
    constraints?: unknown;
  };
  structuredReport?: unknown;
  reportContent?: string;
}

function toPortablePath(value: string): string {
  return value.split(path.sep).join('/');
}

function segments(relativePath: string): string[] {
  return relativePath.replace(/\\/g, '/').split('/').filter(Boolean);
}

function assertVisiblePath(relativePath: string): void {
  for (const segment of segments(relativePath)) {
    const lower = segment.toLowerCase();
    if (EXCLUDED_DIRECTORIES.has(lower)) {
      throw new PathAccessError('Path is excluded from the harness adapter', 403);
    }
    if (lower.startsWith('.') && !VISIBLE_DOTFILES.has(lower)) {
      throw new PathAccessError('Hidden tool configuration is not exposed by the harness adapter', 403);
    }
    if (
      (lower === '.env' || (lower.startsWith('.env.') && lower !== '.env.example')) ||
      lower === 'auth.json' ||
      lower.includes('credentials') ||
      lower.endsWith('.key') ||
      lower.endsWith('.pem')
    ) {
      throw new PathAccessError('Sensitive files are not exposed by the harness adapter', 403);
    }
  }
}

function isReadableTextName(basename: string): boolean {
  const extension = path.extname(basename).toLowerCase();
  const compoundExtension = basename.toLowerCase().endsWith('.env.example') ? '.env.example' : extension;
  return TEXT_EXTENSIONS.has(compoundExtension) || TEXT_FILENAMES.has(basename);
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function assertEvidenceIdentifier(value: string, label: string): void {
  if (!value || !/^[A-Za-z0-9._-]+$/.test(value) || value === '.' || value === '..') {
    throw new PathAccessError(`Invalid Crew ${label}`, 403);
  }
}

function assertCrewResult(value: unknown, workerId: string, runId: string): asserts value is JsonRecord {
  if (!isRecord(value)) {
    throw new PathAccessError('Crew result is not a JSON object', 500);
  }
  if (
    value.schema_version !== 1 ||
    value.worker_id !== workerId ||
    value.run_id !== runId ||
    typeof value.status !== 'string' ||
    typeof value.summary !== 'string' ||
    typeof value.recommendation !== 'string'
  ) {
    throw new PathAccessError('Crew result does not satisfy the review contract', 500);
  }
}

function assertMissionBoard(value: unknown): asserts value is MissionBoard {
  if (!value || typeof value !== 'object') {
    throw new PathAccessError('Mission board is not a JSON object', 500);
  }
  const board = value as Partial<MissionBoard>;
  if (
    typeof board.schema_version !== 'number' ||
    typeof board.generated_at !== 'string' ||
    !Array.isArray(board.stages) ||
    !Array.isArray(board.missions) ||
    !Array.isArray(board.crew) ||
    !board.summary ||
    typeof board.summary !== 'object'
  ) {
    throw new PathAccessError('Mission board does not satisfy the adapter contract', 500);
  }
}

export class HarnessAdapter {
  constructor(public readonly rootPath: string) {}

  getStatus() {
    try {
      const root = resolveExistingPathWithinRoot(this.rootPath, '');
      const boardPath = resolveExistingPathWithinRoot(root, MISSION_BOARD_PATH);
      const board = this.readMissionBoard();
      const boardStat = fs.statSync(boardPath);
      return {
        adapter: 'mcqueenyml-docops',
        project: 'McQueenyML',
        connected: true,
        readOnly: true,
        authority: false,
        root,
        missionBoard: MISSION_BOARD_PATH,
        missionBoardModifiedAt: boardStat.mtime.toISOString(),
        generatedAt: board.generated_at,
        summary: board.summary,
        capabilities: ['missions:read', 'crew:read', 'crew-evidence:read', 'repository:read']
      };
    } catch (error) {
      return {
        adapter: 'mcqueenyml-docops',
        project: 'McQueenyML',
        connected: false,
        readOnly: true,
        authority: false,
        root: this.rootPath,
        missionBoard: MISSION_BOARD_PATH,
        capabilities: [],
        error: error instanceof Error ? error.message : 'Adapter initialization failed'
      };
    }
  }

  readMissionBoard(): MissionBoard {
    const boardPath = resolveExistingPathWithinRoot(this.rootPath, MISSION_BOARD_PATH);
    const board = JSON.parse(fs.readFileSync(boardPath, 'utf-8')) as unknown;
    assertMissionBoard(board);
    return board;
  }

  listCrewReviews(): CrewReviewSummary[] {
    const board = this.readMissionBoard();
    const reviews: CrewReviewSummary[] = [];

    for (const rawMember of board.crew) {
      if (!isRecord(rawMember)) continue;
      const workerId = stringValue(rawMember.id);
      if (!workerId) continue;
      const runtime = isRecord(rawMember.runtime) ? rawMember.runtime : undefined;
      const projectedResult = isRecord(rawMember.last_result)
        ? rawMember.last_result
        : runtime && isRecord(runtime.last_result)
          ? runtime.last_result
          : undefined;
      if (!projectedResult) continue;

      const runId = stringValue(projectedResult.run_id);
      const projectedPath = stringValue(projectedResult.path);
      assertEvidenceIdentifier(workerId, 'worker identifier');
      assertEvidenceIdentifier(runId, 'run identifier');
      const expectedPath = this.crewEvidencePath(workerId, runId, '.json');
      if (projectedPath !== expectedPath) {
        throw new PathAccessError('Projected Crew result path does not match its worker and run', 500);
      }
      reviews.push(this.readCrewReview(workerId, runId));
    }

    return reviews.sort((left, right) => {
      const leftTime = Date.parse(left.completedAt || left.startedAt || '') || 0;
      const rightTime = Date.parse(right.completedAt || right.startedAt || '') || 0;
      return rightTime - leftTime;
    });
  }

  readCrewReview(workerId: string, runId: string): CrewReviewDetail {
    assertEvidenceIdentifier(workerId, 'worker identifier');
    assertEvidenceIdentifier(runId, 'run identifier');

    const resultPath = this.crewEvidencePath(workerId, runId, '.json');
    const result = this.readJsonRecord(resultPath);
    assertCrewResult(result, workerId, runId);

    const boardMember = this.readMissionBoard().crew.find(member => isRecord(member) && member.id === workerId);
    const mutations = isRecord(result.mutations) ? result.mutations : {};
    const filesChanged = stringArray(mutations.files_changed);
    const validation = Array.isArray(result.validation) ? result.validation : [];
    const evidence = (Array.isArray(result.evidence) ? result.evidence : [])
      .filter(isRecord)
      .map(item => ({ kind: stringValue(item.kind, 'evidence'), path: stringValue(item.path) }))
      .filter(item => item.path.startsWith(`reports/crew-runs/${workerId}/`));
    const candidateTruthSurfaces = stringArray(result.candidate_truth_surfaces);
    const reportPath = this.crewEvidencePath(workerId, runId, '.md');
    const requestPath = this.crewEvidencePath(workerId, runId, '.request.json');
    const request = this.readOptionalJsonRecord(requestPath);
    const reportContent = this.readOptionalText(reportPath);

    return {
      id: `${workerId}:${runId}`,
      runId,
      workerId,
      displayName: isRecord(boardMember) ? stringValue(boardMember.display_name, workerId) : workerId,
      role: isRecord(boardMember) ? stringValue(boardMember.role) || undefined : undefined,
      status: stringValue(result.status),
      mode: stringValue(result.mode, 'unknown'),
      runtime: stringValue(result.runtime, 'unknown'),
      recommendation: stringValue(result.recommendation),
      summary: stringValue(result.summary),
      startedAt: stringValue(result.started_at) || undefined,
      completedAt: stringValue(result.completed_at || result.created_at) || undefined,
      missionId: stringValue(result.mission_id || request?.mission_id) || undefined,
      resultPath,
      reportPath: reportContent === undefined ? undefined : reportPath,
      filesChanged: filesChanged.length,
      validationCount: validation.length,
      candidateCount: candidateTruthSurfaces.length,
      mutationProposal: false,
      evidence,
      mutations: {
        filesChanged,
        gitWrites: mutations.git_writes === true,
        githubWrites: mutations.github_writes === true
      },
      validation,
      candidateTruthSurfaces,
      notes: stringArray(result.notes),
      request: request ? {
        path: requestPath,
        requestedBy: stringValue(request.requested_by) || undefined,
        requestedAt: stringValue(request.requested_at) || undefined,
        inputs: request.inputs,
        constraints: request.constraints
      } : undefined,
      structuredReport: result.report,
      reportContent
    };
  }

  listFiles(relativePath = ''): HarnessFileEntry[] {
    assertVisiblePath(relativePath);
    const directory = resolveExistingPathWithinRoot(this.rootPath, relativePath);
    const stat = fs.statSync(directory);
    if (!stat.isDirectory()) {
      throw new PathAccessError('Requested path is not a directory', 400);
    }

    const root = fs.realpathSync(this.rootPath);
    return fs.readdirSync(directory, { withFileTypes: true })
      .filter(entry => !entry.isSymbolicLink())
      .filter(entry => !entry.isDirectory() || !EXCLUDED_DIRECTORIES.has(entry.name.toLowerCase()))
      .filter(entry => {
        try {
          assertVisiblePath(path.join(relativePath, entry.name));
          if (entry.isFile()) {
            const entryStat = fs.statSync(path.join(directory, entry.name));
            if (entryStat.size > MAX_TEXT_FILE_BYTES || !isReadableTextName(entry.name)) return false;
          }
          return true;
        } catch {
          return false;
        }
      })
      .map(entry => {
        const fullPath = path.join(directory, entry.name);
        const entryStat = fs.statSync(fullPath);
        return {
          name: entry.name,
          path: toPortablePath(path.relative(root, fullPath)),
          isDirectory: entry.isDirectory(),
          size: entryStat.size,
          lastModified: entryStat.mtime.toISOString()
        };
      })
      .sort((left, right) => {
        if (left.isDirectory !== right.isDirectory) return left.isDirectory ? -1 : 1;
        return left.name.localeCompare(right.name);
      });
  }

  readFile(relativePath: string): { path: string; content: string; size: number; lastModified: string } {
    assertVisiblePath(relativePath);
    const filePath = resolveExistingPathWithinRoot(this.rootPath, relativePath);
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      throw new PathAccessError('Requested path is not a file', 400);
    }
    if (stat.size > MAX_TEXT_FILE_BYTES) {
      throw new PathAccessError('File exceeds the 1 MB harness read limit', 413);
    }

    const basename = path.basename(filePath);
    if (!isReadableTextName(basename)) {
      throw new PathAccessError('Only text source and documentation files can be read', 415);
    }

    return {
      path: toPortablePath(path.relative(fs.realpathSync(this.rootPath), filePath)),
      content: fs.readFileSync(filePath, 'utf-8'),
      size: stat.size,
      lastModified: stat.mtime.toISOString()
    };
  }

  private crewEvidencePath(workerId: string, runId: string, suffix: string): string {
    return `reports/crew-runs/${workerId}/${runId}${suffix}`;
  }

  private readJsonRecord(relativePath: string): JsonRecord {
    const filePath = resolveExistingPathWithinRoot(this.rootPath, relativePath);
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_TEXT_FILE_BYTES) {
      throw new PathAccessError('Crew evidence file is unavailable or exceeds the read limit', 413);
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown;
    if (!isRecord(parsed)) throw new PathAccessError('Crew evidence is not a JSON object', 500);
    return parsed;
  }

  private readOptionalJsonRecord(relativePath: string): JsonRecord | undefined {
    try {
      return this.readJsonRecord(relativePath);
    } catch (error) {
      if (error instanceof PathAccessError && error.statusCode === 404) return undefined;
      throw error;
    }
  }

  private readOptionalText(relativePath: string): string | undefined {
    try {
      return this.readFile(relativePath).content;
    } catch (error) {
      if (error instanceof PathAccessError && error.statusCode === 404) return undefined;
      throw error;
    }
  }
}

export const harness = new HarnessAdapter(
  process.env.MCQUEENYML_ROOT || 'C:/McQueenyML'
);
