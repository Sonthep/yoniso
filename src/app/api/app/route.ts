import { NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { body, HttpError, rateLimit, requireIdentity, sameOrigin } from '@/lib/server';
import { readData, writeData, deleteData } from '@/lib/store';
import { startSchema, journalSchema, weeklyNoteSchema, type Session } from '@/lib/schemas';
import { getModule } from '@/lib/content';
import { trainer } from '@/lib/trainer';
import { learnerProfile } from '@/lib/adaptive';
export const runtime = 'nodejs';
function fail(e: unknown) {
  const status = e instanceof HttpError ? e.status : e instanceof z.ZodError ? 400 : 500;
  return NextResponse.json(
    {
      error:
        e instanceof HttpError
          ? e.message
          : e instanceof z.ZodError
            ? 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'
            : 'บันทึกหรือเชื่อมต่อบริการไม่ได้ กรุณาลองใหม่',
    },
    { status },
  );
}
export async function GET() {
  try {
    const user = await requireIdentity();
    return NextResponse.json((await readData(user.id)).data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return fail(e);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireIdentity();
    rateLimit(user.id);
    const input = await body(request);
    const action = z
      .enum([
        'start',
        'answer',
        'advance',
        'hint',
        'journal',
        'deleteJournal',
        'weeklyNote',
        'deleteData',
      ])
      .parse(input.action);
    if (action === 'deleteData') {
      if (input.confirm !== 'DELETE') throw new HttpError(400, 'กรุณายืนยันการลบ');
      await deleteData(user.id);
      return NextResponse.json({ ok: true });
    }
    const { data, version } = await readData(user.id);
    let result: unknown = { ok: true };
    if (action === 'start') {
      const config = startSchema.parse(input);
      const m = getModule(config.moduleId);
      const session: Session = {
        ...config,
        id: randomUUID(),
        phase: 0,
        status: 'active',
        createdAt: new Date().toISOString(),
        messages: [
          {
            role: 'assistant',
            phase: 0,
            text: `ก่อนเริ่ม ลองอธิบายด้วยความเข้าใจของคุณเองว่า ${m.application} มีประโยชน์อย่างไรในบริบท${config.domain}?`,
          },
        ],
      };
      data.sessions.unshift(session);
      result = session;
    } else if (action === 'journal') {
      const entry = {
        ...journalSchema.parse(input),
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };
      data.journals.unshift(entry);
      result = entry;
    } else if (action === 'weeklyNote') {
      // Upsert: one reflection per week; keep at most a year of them.
      const entry = { ...weeklyNoteSchema.parse(input), updatedAt: new Date().toISOString() };
      data.weeklyNotes = [
        entry,
        ...(data.weeklyNotes ?? []).filter((n) => n.weekStart !== entry.weekStart),
      ]
        .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
        .slice(0, 53);
      result = entry;
    } else if (action === 'deleteJournal') {
      const id = z.uuid().parse(input.id);
      data.journals = data.journals.filter((j) => j.id !== id);
    } else {
      const id = z.uuid().parse(input.id);
      const session = data.sessions.find((s) => s.id === id);
      if (!session) throw new HttpError(404, 'ไม่พบบทฝึก');
      if (session.status === 'completed') throw new HttpError(409, 'บทฝึกจบแล้ว');
      const m = getModule(session.moduleId);
      if (action === 'hint') {
        if (!session.messages.some((x) => x.role === 'user' && x.phase === session.phase))
          throw new HttpError(400, 'ลองตอบด้วยตนเองก่อนขอคำใบ้');
        session.messages.push({ role: 'assistant', phase: session.phase, text: m.hint });
      } else if (action === 'answer') {
        const answer = z.string().trim().min(10).max(6000).parse(input.answer);
        if (session.messages.length >= 80)
          throw new HttpError(400, 'ถึงจำนวนข้อความสูงสุดแล้ว กรุณาจบบทฝึก');
        rateLimit('ai:' + user.id, 8);
        const assessment = await trainer().assess(
          session,
          answer,
          learnerProfile(data.sessions, session.moduleId),
        );
        session.messages.push(
          { role: 'user', phase: session.phase, text: answer },
          {
            role: 'assistant',
            phase: session.phase,
            text: assessment.feedback + '\n\n' + assessment.question,
          },
        );
        session.assessment = assessment;
        if (!assessment.simulated) {
          const at = new Date().toISOString();
          session.evidence = [
            ...(session.evidence ?? []),
            ...assessment.dimensions
              .filter((d) => d.score !== null)
              .map((d) => ({ skill: d.skill, score: d.score!, confidence: d.confidence, at })),
          ];
        }
      } else {
        if (!session.messages.some((x) => x.role === 'user' && x.phase === session.phase))
          throw new HttpError(400, 'กรุณาตอบคำถามในขั้นตอนนี้ก่อน');
        if (session.phase === 4) {
          session.reflection = z.string().trim().min(10).max(5000).parse(input.reflection);
          session.status = 'completed';
          session.completedAt = new Date().toISOString();
        } else {
          session.phase++;
          session.messages.push({
            role: 'assistant',
            phase: session.phase,
            text:
              session.phase === 1
                ? `หลักการ: ${m.principle}\n\nการประยุกต์ร่วมสมัย: ${m.application}\n\nลองยกตัวอย่างการใช้หลักการนี้ในบริบท${session.domain}ของคุณ`
                : session.phase === 2
                  ? session.customProblem || m.scenario
                  : session.phase === 3
                    ? session.assessment?.question || m.question
                    : m.transfer + '\n\nสรุปสิ่งที่ได้เรียนรู้ จุดที่ปรับความคิด และสิ่งที่จะทดลองทำ',
          });
        }
      }
      result = session;
    }
    await writeData(user.id, data, version);
    return NextResponse.json(result);
  } catch (e) {
    return fail(e);
  }
}
