import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { randomBytes, createHash } from 'node:crypto';
export function demoMode() {
  const mode = process.env.APP_MODE || 'demo';
  if (mode !== 'demo' && mode !== 'supabase') throw new Error('Invalid APP_MODE');
  if (mode === 'demo' && process.env.NODE_ENV === 'production')
    throw new Error('Demo mode is disabled in production');
  return mode === 'demo';
}
export async function supabase() {
  const jar = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured');
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        try {
          for (const { name, value, options } of items) {
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
            });
          }
        } catch {
          /* Server Components cannot set cookies. proxy.ts refreshes them first. */
        }
      },
    },
  });
}
export async function identity() {
  if (demoMode()) {
    const token = (await cookies()).get('yoniso_demo')?.value;
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    return {
      id: createHash('sha256').update(token).digest('hex'),
      email: 'Local learner',
      demo: true,
    };
  }
  const client = await supabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email || '', demo: false };
}
export async function createDemo() {
  const token = randomBytes(32).toString('hex');
  (await cookies()).set('yoniso_demo', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function requireIdentity() {
  const user = await identity();
  if (!user) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');
  return user;
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  let parsed: URL;
  try {
    parsed = new URL(origin || '');
  } catch {
    throw new HttpError(403, 'Invalid request origin');
  }
  const host = request.headers.get('host') || new URL(request.url).host;
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.host !== host)
    throw new HttpError(403, 'Invalid request origin');
}
const rates = new Map<string, { count: number; until: number }>();
export function rateLimit(key: string, limit = 30) {
  const now = Date.now();
  if (rates.size > 10000) for (const [k, v] of rates) if (v.until < now) rates.delete(k);
  const bucket = rates.get(key);
  if (bucket && bucket.until > now) {
    if (bucket.count >= limit) throw new HttpError(429, 'มีคำขอมากเกินไป กรุณารอสักครู่');
    bucket.count++;
  } else rates.set(key, { count: 1, until: now + 60000 });
}
export async function body(request: Request) {
  const text = await request.text();
  if (Buffer.byteLength(text) > 64000) throw new HttpError(413, 'ข้อมูลมีขนาดใหญ่เกินไป');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}
