import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import {
  body,
  createDemo,
  demoMode,
  HttpError,
  rateLimit,
  sameOrigin,
  supabase,
} from '@/lib/server';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const input = await body(request);
    const action = z.enum(['demo', 'signin', 'signup', 'signout']).parse(input.action);
    rateLimit('auth:' + request.headers.get('x-forwarded-for'), 10);
    if (action === 'signout') {
      if (demoMode()) (await cookies()).delete('yoniso_demo');
      else await (await supabase()).auth.signOut();
      return NextResponse.json({ ok: true });
    }
    if (action === 'demo') {
      if (!demoMode()) throw new HttpError(403, 'Demo is disabled');
      await createDemo();
      return NextResponse.json({ ok: true });
    }
    if (demoMode()) throw new HttpError(400, 'ใช้ปุ่มเข้าสู่โหมดพัฒนา');
    const { email, password } = z
      .object({ email: z.email().max(254), password: z.string().min(8).max(128) })
      .parse(input);
    const client = await supabase();
    const { data, error } =
      action === 'signup'
        ? await client.auth.signUp({ email, password })
        : await client.auth.signInWithPassword({ email, password });
    if (error) throw new HttpError(400, 'เข้าสู่ระบบไม่ได้ กรุณาตรวจสอบข้อมูลหรืออีเมลยืนยัน');
    return NextResponse.json({ ok: true, confirmationRequired: !data.session });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? 'กรุณาตรวจสอบอีเมลและรหัสผ่าน (อย่างน้อย 8 ตัวอักษร)'
            : e instanceof HttpError
              ? e.message
              : 'Authentication unavailable',
      },
      { status: e instanceof HttpError ? e.status : 400 },
    );
  }
}
