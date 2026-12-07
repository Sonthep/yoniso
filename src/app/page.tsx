import { identity, demoMode } from '@/lib/server';
import { Workspace } from '@/components/workspace';
export const dynamic = 'force-dynamic';
export default async function Page() {
  try {
    const user = await identity();
    return <Workspace user={user} demo={demoMode()} mock={process.env.AI_PROVIDER !== 'openai'} />;
  } catch {
    return (
      <main className="setup">
        <h1>YONISO</h1>
        <h2>กรุณาตั้งค่าบริการก่อนเริ่ม</h2>
        <p>
          Production ต้องใช้ APP_MODE=supabase และ Supabase credentials ตรวจสอบ .env.example และ
          README.md
        </p>
      </main>
    );
  }
}
