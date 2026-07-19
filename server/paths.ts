import fs from 'fs';
import path from 'path';

export class PathAccessError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'PathAccessError';
  }
}

function normalizeRequestedPath(requestedPath: string): string {
  if (typeof requestedPath !== 'string' || requestedPath.includes('\0')) {
    throw new PathAccessError('Invalid path', 400);
  }

  const trimmed = requestedPath.trim();
  if (path.isAbsolute(trimmed) || /^[a-zA-Z]:[\\/]/.test(trimmed) || trimmed.startsWith('\\\\')) {
    throw new PathAccessError('Absolute paths are not allowed', 403);
  }

  return trimmed.replace(/[\\/]+/g, path.sep);
}

function isWithin(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative === '' || (
    relative !== '..' &&
    !relative.startsWith('..' + path.sep) &&
    !path.isAbsolute(relative)
  );
}

function realRoot(rootPath: string): string {
  if (!fs.existsSync(rootPath)) {
    throw new PathAccessError('Root directory does not exist', 404);
  }
  return fs.realpathSync(rootPath);
}

export function resolveExistingPathWithinRoot(rootPath: string, requestedPath: string): string {
  const root = realRoot(rootPath);
  const candidate = path.resolve(root, normalizeRequestedPath(requestedPath));
  if (!isWithin(root, candidate)) {
    throw new PathAccessError('Path escapes the configured root', 403);
  }
  if (!fs.existsSync(candidate)) {
    throw new PathAccessError('Path does not exist', 404);
  }

  const realCandidate = fs.realpathSync(candidate);
  if (!isWithin(root, realCandidate)) {
    throw new PathAccessError('Resolved path escapes the configured root', 403);
  }
  return realCandidate;
}

export function resolveWritablePathWithinRoot(rootPath: string, requestedPath: string): string {
  const root = realRoot(rootPath);
  const normalized = normalizeRequestedPath(requestedPath);
  if (!normalized) {
    throw new PathAccessError('A file path is required', 400);
  }

  const candidate = path.resolve(root, normalized);
  if (!isWithin(root, candidate)) {
    throw new PathAccessError('Path escapes the configured root', 403);
  }

  if (fs.existsSync(candidate)) {
    const realCandidate = fs.realpathSync(candidate);
    if (!isWithin(root, realCandidate)) {
      throw new PathAccessError('Writable path resolves outside the configured root', 403);
    }
    return realCandidate;
  }

  let existingAncestor = path.dirname(candidate);
  while (!fs.existsSync(existingAncestor)) {
    const parent = path.dirname(existingAncestor);
    if (parent === existingAncestor) {
      throw new PathAccessError('No writable parent exists inside the configured root', 403);
    }
    existingAncestor = parent;
  }

  const realAncestor = fs.realpathSync(existingAncestor);
  if (!isWithin(root, realAncestor)) {
    throw new PathAccessError('Writable path resolves outside the configured root', 403);
  }
  return candidate;
}
