export type Plan = 'none' | 'individual' | 'business';
export type Role = 'owner' | 'editor' | 'viewer';
export interface Account {
  id: string;
  email: string;
  approved: number;
  plan: Plan;
  active: number;
  seats: number;
  deleting_at: number | null;
}
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Database { prepare(query: string): Statement }
export interface Bucket {
  put(key: string, data: Uint8Array, options?: { onlyIf: Headers }): Promise<object | null>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string | string[]): Promise<void>;
  list(options: { prefix: string; limit: number }): Promise<{ objects: { key: string }[] }>;
}
export interface Environment {
  DB?: Database;
  BACKUPS?: Bucket;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUDIENCE?: string;
  PRIVATE_BETA_ENABLED?: string;
  SHARED_WORKSPACES_ENABLED?: string;
}
export interface Identity { account: Account; freshUntil: number; sessionDigest?: string }
export type ReadyEnv = Environment & { DB: Database; BACKUPS: Bucket };

export const MAX_BYTES = 1_000_000_000;
export const PART_BYTES = 8 * 1024 * 1024;
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
export function json(body: object, status = 200): Response {
  return Response.json(body, { status, headers });
}
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
export function reject(status: number, code: string, message: string): never {
  throw new ApiError(status, code, message);
}
export const unauthorized = () => reject(401, 'unauthorized', 'Sign in to continue.');
export const locked = () => reject(402, 'plan_required', 'An active cloud plan is required.');
export const forbidden = () => reject(403, 'forbidden', 'This action is unavailable for your role.');
export const notFound = () => reject(404, 'not_found', 'Resource not found.');
export const invalid = (message: string) => reject(400, 'invalid_request', message);

export async function boundedBody(request: Request, maxBytes: number) {
  const reader = request.body?.getReader();
  const length = request.headers.get('content-length');
  if (!reader || (length !== null && (!/^\d+$/.test(length) || Number(length) > maxBytes))) return invalid('Invalid request size.');
  const buffer = new Uint8Array(maxBytes);
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > maxBytes) {
        await reader.cancel();
        return invalid('Request is too large.');
      }
      buffer.set(value, offset);
      offset += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return buffer.subarray(0, offset);
}

export async function bodyObject(request: Request, maxBytes = 4096): Promise<Record<string, unknown>> {
  const data = await boundedBody(request, maxBytes);
  let input: unknown;
  try { input = JSON.parse(new TextDecoder().decode(data)); } catch { return invalid('Invalid JSON.'); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid('Expected an object.');
  return input as Record<string, unknown>;
}
