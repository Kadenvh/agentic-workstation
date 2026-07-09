// Best-effort Langfuse tracing for agent LLM calls.
// Mirrors the McQueenyML python-processor pattern: when LANGFUSE_PUBLIC_KEY /
// LANGFUSE_SECRET_KEY are present, each generation is posted to the Langfuse
// ingestion API; when absent (or Langfuse is down) everything is a silent no-op.
// Uses the public ingestion endpoint directly so no SDK dependency is needed.

const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
const secretKey = process.env.LANGFUSE_SECRET_KEY;
const host = (process.env.LANGFUSE_HOST || process.env.LANGFUSE_BASE_URL || 'http://langfuse:3000').replace(/\/$/, '');

const enabled = Boolean(publicKey && secretKey);
if (!enabled) {
  console.log('[Langfuse] Tracing DISABLED (LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY not set).');
} else {
  console.log(`[Langfuse] Tracing enabled -> ${host}`);
}

const authHeader = enabled
  ? 'Basic ' + Buffer.from(`${publicKey}:${secretKey}`).toString('base64')
  : '';

interface GenerationTrace {
  name: string;
  model: string;
  input: unknown;
  output: unknown;
  startTime: Date;
  endTime: Date;
  usage?: { input?: number; output?: number };
  metadata?: Record<string, unknown>;
  tags?: string[];
  error?: string;
}

export async function traceGeneration(gen: GenerationTrace): Promise<void> {
  if (!enabled) return;
  const traceId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const now = new Date().toISOString();
  const batch = [
    {
      id: `${traceId}-trace`,
      type: 'trace-create',
      timestamp: now,
      body: {
        id: traceId,
        name: gen.name,
        timestamp: gen.startTime.toISOString(),
        input: gen.input,
        output: gen.error ? { error: gen.error } : gen.output,
        metadata: { source: 'agentic-workstation', ...gen.metadata },
        tags: gen.tags,
      },
    },
    {
      id: `${traceId}-gen`,
      type: 'generation-create',
      timestamp: now,
      body: {
        id: `${traceId}-g`,
        traceId,
        name: gen.name,
        model: gen.model,
        input: gen.input,
        output: gen.error ? { error: gen.error } : gen.output,
        startTime: gen.startTime.toISOString(),
        endTime: gen.endTime.toISOString(),
        usage: gen.usage,
        level: gen.error ? 'ERROR' : 'DEFAULT',
        statusMessage: gen.error,
        metadata: gen.metadata,
      },
    },
  ];
  try {
    await fetch(`${host}/api/public/ingestion`, {
      method: 'POST',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch }),
    });
  } catch (err) {
    // Tracing must never affect the underlying call; log once per failure and move on.
    console.warn('[Langfuse] Trace delivery failed (non-fatal):', (err as Error).message);
  }
}
