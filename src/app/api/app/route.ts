import { NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { body, HttpError, rateLimit, requireIdentity, sameOrigin } from '@/lib/server';
import { readData, writeData, deleteData } from '@/lib/store';
import {
  startSchema,
  journalSchema,
  weeklyNoteSchema,
  projectSchema,
  projectLogSchema,
  memorySchema,
  type Project,
  type Session,
  type UserData,
} from '@/lib/schemas';
import { MAX_LOGS, MAX_PROJECTS, bangkokDate, bangkokNoon } from '@/lib/mastery';
import { getModule } from '@/lib/content';
import { trainer } from '@/lib/trainer';
import { MAX_MEMORIES, addProposals, memoryContext, prefsOf } from '@/lib/memory';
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
function findProject(data: UserData, id: unknown): Project {
  const projectId = z.uuid().parse(id);
  const project = data.projects?.find((p) => p.id === projectId);
  if (!project) throw new HttpError(404, 'ไม่พบโครงการ');
  return project;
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
        'projectSave',
        'projectStatus',
        'projectDelete',
        'projectLog',
        'projectDeleteLog',
        'memorySave',
        'memoryDelete',
        'memoryReview',
        'memoryPrefs',
        'patternDispute',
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
    } else if (action === 'projectSave') {
      const { id, ...plan } = projectSchema.parse(input);
      const now = new Date().toISOString();
      data.projects ??= [];
      if (id) {
        const project = findProject(data, id);
        Object.assign(project, plan, { planUpdatedAt: now });
        result = project;
      } else {
        if (data.projects.length >= MAX_PROJECTS)
          throw new HttpError(400, `สร้างโครงการได้สูงสุด ${MAX_PROJECTS} โครงการ`);
        const project: Project = {
          ...plan,
          id: randomUUID(),
          status: 'active',
          createdAt: now,
          planUpdatedAt: now,
          logs: [],
        };
        data.projects.unshift(project);
        result = project;
      }
    } else if (action === 'projectStatus') {
      const project = findProject(data, input.projectId);
      project.status = z.enum(['active', 'paused', 'done']).parse(input.status);
      result = project;
    } else if (action === 'projectDelete') {
      const project = findProject(data, input.projectId);
      data.projects = data.projects!.filter((p) => p.id !== project.id);
    } else if (action === 'projectLog') {
      const { projectId, date, ...log } = projectLogSchema.parse(input);
      const project = findProject(data, projectId);
      if (log.focusArea && !project.focusAreas.includes(log.focusArea))
        throw new HttpError(400, 'ไม่พบจุดที่ใส่ใจนี้ในแผน');
      const today = bangkokDate(new Date());
      const earliest = bangkokDate(new Date(Date.now() - 60 * 86_400_000));
      if (date && (date > today || date < earliest))
        throw new HttpError(400, 'บันทึกย้อนหลังได้ไม่เกิน 60 วัน และไม่ใช่วันในอนาคต');
      const entry = {
        ...log,
        id: randomUUID(),
        at: date && date !== today ? bangkokNoon(date) : new Date().toISOString(),
      };
      project.logs = [entry, ...project.logs]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, MAX_LOGS);
      result = project;
    } else if (action === 'projectDeleteLog') {
      const project = findProject(data, input.projectId);
      const logId = z.uuid().parse(input.logId);
      project.logs = project.logs.filter((l) => l.id !== logId);
      result = project;
    } else if (action === 'memorySave') {
      const { id, ...fields } = memorySchema.parse(input);
      const now = new Date().toISOString();
      data.memories ??= [];
      if (id) {
        const memory = data.memories.find((m) => m.id === id);
        if (!memory) throw new HttpError(404, 'ไม่พบความจำนี้');
        Object.assign(memory, fields, { updatedAt: now });
        result = memory;
      } else {
        if (data.memories.filter((m) => m.status === 'active').length >= MAX_MEMORIES)
          throw new HttpError(400, `บันทึกความจำได้สูงสุด ${MAX_MEMORIES} รายการ`);
        const memory = {
          ...fields,
          id: randomUUID(),
          source: 'user' as const,
          status: 'active' as const,
          createdAt: now,
          updatedAt: now,
        };
        data.memories.unshift(memory);
        result = memory;
      }
    } else if (action === 'memoryDelete') {
      const id = z.uuid().parse(input.id);
      data.memories = (data.memories ?? []).filter((m) => m.id !== id);
    } else if (action === 'memoryReview') {
      const id = z.uuid().parse(input.id);
      const decision = z.enum(['accept', 'reject']).parse(input.decision);
      const memory = data.memories?.find((m) => m.id === id && m.status === 'pending');
      if (!memory) throw new HttpError(404, 'ไม่พบข้อเสนอนี้');
      if (decision === 'reject') data.memories = data.memories!.filter((m) => m.id !== id);
      else {
        if (data.memories!.filter((m) => m.status === 'active').length >= MAX_MEMORIES)
          throw new HttpError(400, `บันทึกความจำได้สูงสุด ${MAX_MEMORIES} รายการ`);
        if (input.text !== undefined) memory.text = memorySchema.shape.text.parse(input.text);
        memory.status = 'active';
        memory.updatedAt = new Date().toISOString();
        result = memory;
      }
    } else if (action === 'memoryPrefs') {
      const prefs = z
        .object({
          useWithAI: z.boolean().optional(),
          hide: z.string().max(200).optional(),
          unhide: z.string().max(200).optional(),
        })
        .parse(input);
      const current = prefsOf(data);
      const hidden = new Set(current.hidden);
      if (prefs.hide) hidden.add(prefs.hide);
      if (prefs.unhide) hidden.delete(prefs.unhide);
      data.memoryPrefs = {
        useWithAI: prefs.useWithAI ?? current.useWithAI,
        hidden: [...hidden].slice(-500),
      };
      result = data.memoryPrefs;
    } else if (action === 'patternDispute') {
      // Allowed on completed sessions too: disputing is a review action.
      const sessionId = z.uuid().parse(input.id);
      const recordId = z.uuid().parse(input.recordId);
      const pattern = z.string().max(60).parse(input.pattern);
      const disputed = z.boolean().parse(input.disputed);
      const target = data.sessions.find((s) => s.id === sessionId);
      const record = target?.patternLog?.find((r) => r.id === recordId);
      const entry = record?.patterns.find((p) => p.pattern === pattern);
      if (!entry) throw new HttpError(404, 'ไม่พบรูปแบบนี้');
      entry.disputed = disputed || undefined;
      result = target;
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
        const attempt =
          session.messages.filter((x) => x.role === 'user' && x.phase === session.phase).length + 1;
        const assessment = await trainer().assess(
          session,
          answer,
          memoryContext(data, session.moduleId),
        );
        if (assessment.memoryCandidates.length && prefsOf(data).useWithAI)
          data.memories = addProposals(
            data.memories ?? [],
            assessment.memoryCandidates,
            new Date().toISOString(),
            randomUUID,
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
          session.patternLog = [
            ...(session.patternLog ?? []),
            { id: randomUUID(), phase: session.phase, attempt, at, patterns: assessment.patterns },
          ].slice(-80);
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
