/**
 * Mastery projects (Phase 2): insights over a learner-authored plan and its
 * practice log, organised by the four bases of success (อิทธิบาท 4):
 *
 *   ฉันทะ (chanda)   — reconnect with why, when practice has lapsed;
 *   วิริยะ (viriya)  — cadence actually kept vs. planned, over full weeks;
 *   จิตตะ (citta)    — which focus areas received attention recently;
 *   วิมังสา (vimamsa) — whether practice is observed, and when to revise the plan.
 *
 * Deterministic and pure (`now` injectable). Nudges are gentle suggestions, not
 * scores: the plan warns against pressure and addiction to points.
 */
import { shiftWeek, weekBounds, weekStartOf } from './review';
import type { Project, ProjectLog } from './schemas';

const DAY = 86_400_000;
const BANGKOK_OFFSET = 7 * 3_600_000;
export const MAX_PROJECTS = 20;
export const MAX_LOGS = 500;
const RECENT_DAYS = 28;
const LAPSE_DAYS = 14;
const REVIEW_AFTER_DAYS = 28;
const REVIEW_AFTER_LOGS = 4;

/** Noon Bangkok on a calendar date, as an ISO instant. */
export const bangkokNoon = (date: string) =>
  new Date(Date.parse(`${date}T12:00:00Z`) - BANGKOK_OFFSET).toISOString();
export const bangkokDate = (d: Date) =>
  new Date(d.getTime() + BANGKOK_OFFSET).toISOString().slice(0, 10);

export type Pillar = 'chanda' | 'viriya' | 'citta' | 'vimamsa';
export type Nudge = { pillar: Pillar; th: string; en: string };
export type WeekPractice = {
  weekStart: string;
  sessions: number;
  minutes: number;
  met: boolean;
};

const logsIn = (logs: ProjectLog[], start: number, end: number) =>
  logs.filter((l) => {
    const t = Date.parse(l.at);
    return t >= start && t < end;
  });

export function projectInsights(p: Project, now = new Date()) {
  const current = weekStartOf(now);
  const { start: weekStart, end: weekEnd } = weekBounds(current);
  const thisWeekLogs = logsIn(p.logs, weekStart, weekEnd);
  const thisWeek = {
    sessions: thisWeekLogs.length,
    minutes: thisWeekLogs.reduce((n, l) => n + l.minutes, 0),
    targetSessions: p.sessionsPerWeek,
    targetMinutes: p.sessionsPerWeek * p.minutesPerSession,
  };

  // Last four *full* weeks, but none before the project existed.
  const createdWeek = weekStartOf(new Date(p.createdAt));
  const weeks: WeekPractice[] = [1, 2, 3, 4]
    .map((n) => shiftWeek(current, -n))
    .filter((w) => w >= createdWeek)
    .map((w) => {
      const { start, end } = weekBounds(w);
      const l = logsIn(p.logs, start, end);
      return {
        weekStart: w,
        sessions: l.length,
        minutes: l.reduce((n, x) => n + x.minutes, 0),
        met: l.length >= p.sessionsPerWeek,
      };
    })
    .reverse();
  const weeksMet = weeks.filter((w) => w.met).length;

  const sorted = [...p.logs].sort((a, b) => a.at.localeCompare(b.at));
  const last = sorted.at(-1) ?? null;
  const daysSinceLast = last ? Math.floor((now.getTime() - Date.parse(last.at)) / DAY) : null;
  const ageDays = Math.floor((now.getTime() - Date.parse(p.createdAt)) / DAY);

  const recent = logsIn(p.logs, now.getTime() - RECENT_DAYS * DAY, now.getTime() + DAY);
  const focus = p.focusAreas.map((area) => {
    const l = recent.filter((x) => x.focusArea === area);
    return { area, sessions: l.length, minutes: l.reduce((n, x) => n + x.minutes, 0) };
  });
  const neglected = focus.filter((f) => f.sessions === 0).map((f) => f.area);

  const lastTen = sorted.slice(-10);
  const observed = lastTen.filter((l) => l.observation).length;
  const adjustments = recent.filter((l) => l.adjustment).length;
  const logsSincePlan = p.logs.filter((l) => l.at > p.planUpdatedAt).length;
  const daysSincePlan = Math.floor((now.getTime() - Date.parse(p.planUpdatedAt)) / DAY);
  const reviewDue = daysSincePlan >= REVIEW_AFTER_DAYS && logsSincePlan >= REVIEW_AFTER_LOGS;

  const nudges: Nudge[] = [];
  if (p.status === 'active') {
    if (daysSinceLast !== null && daysSinceLast >= LAPSE_DAYS)
      nudges.push({
        pillar: 'chanda',
        th: `ไม่ได้ฝึกมา ${daysSinceLast} วัน ลองกลับไปอ่านว่าทำไมเรื่องนี้สำคัญกับคุณ แล้วเริ่มด้วยครั้งสั้น ๆ`,
        en: `No practice for ${daysSinceLast} days. Re-read why this matters to you, then start with a short session`,
      });
    else if (daysSinceLast === null && ageDays >= 7)
      nudges.push({
        pillar: 'chanda',
        th: 'ยังไม่มีบันทึกการฝึก ลองเริ่มจากครั้งเล็กที่สุดที่ทำได้วันนี้',
        en: 'No practice logged yet. Start with the smallest session you can do today',
      });
    if (weeks.length >= 2 && weeksMet * 2 < weeks.length)
      nudges.push({
        pillar: 'viriya',
        th: `ทำได้ตามเป้า ${weeksMet}/${weeks.length} สัปดาห์ ลองลดเป้าให้เล็กลงแต่สม่ำเสมอ ดีกว่าเป้าใหญ่ที่ทำไม่ได้`,
        en: `Cadence met in ${weeksMet}/${weeks.length} weeks. A smaller, steady target beats an ambitious one you can’t keep`,
      });
    if (p.logs.length >= 3 && neglected.length && neglected.length < p.focusAreas.length)
      nudges.push({
        pillar: 'citta',
        th: `4 สัปดาห์ที่ผ่านมายังไม่ได้ใส่ใจ: ${neglected.join(', ')}`,
        en: `Not practised in the last 4 weeks: ${neglected.join(', ')}`,
      });
    if (lastTen.length >= 3 && observed * 2 < lastTen.length)
      nudges.push({
        pillar: 'vimamsa',
        th: 'บันทึกสิ่งที่สังเกตหรือวัดได้ทุกครั้ง เพื่อรู้ว่าวิธีฝึกได้ผลหรือไม่',
        en: 'Note what you observed or measured each time, so you can tell whether the method works',
      });
    if (reviewDue)
      nudges.push({
        pillar: 'vimamsa',
        th: `ฝึกไปแล้ว ${logsSincePlan} ครั้งตั้งแต่ปรับแผนล่าสุด ถึงเวลาทบทวนว่าแผนยังเหมาะอยู่หรือไม่`,
        en: `${logsSincePlan} sessions since the plan was last revised. Time to check whether it still fits`,
      });
  }

  return {
    thisWeek,
    weeks,
    weeksMet,
    totalSessions: p.logs.length,
    totalMinutes: p.logs.reduce((n, l) => n + l.minutes, 0),
    daysSinceLast,
    focus,
    neglected,
    observationRate: lastTen.length ? observed / lastTen.length : null,
    adjustments,
    reviewDue,
    nudges,
  };
}

/**
 * Text used as the "bring your own problem" prompt when the learner analyses a
 * project in a อิทธิบาท 4 training session. Only sent to the AI if the learner
 * starts that session.
 */
export function projectProblem(p: Project) {
  const last = [...p.logs].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
  const lines = [
    `โครงการฝึกฝน: ${p.title}`,
    `เหตุที่สำคัญ (ฉันทะ): ${p.chanda}`,
    `จังหวะการฝึก (วิริยะ): ${p.sessionsPerWeek} ครั้ง/สัปดาห์ ครั้งละ ${p.minutesPerSession} นาที`,
    `จุดที่ใส่ใจ (จิตตะ): ${p.focusAreas.join(', ')}`,
    `วิธีตรวจสอบพัฒนาการ (วิมังสา): ${p.vimamsa}`,
    last?.observation ? `สิ่งที่สังเกตล่าสุด: ${last.observation}` : '',
    'วิเคราะห์ว่าแผนฝึกนี้ควรปรับอย่างไรเพื่อให้พัฒนาได้จริง',
  ].filter(Boolean);
  return lines.join('\n').slice(0, 3000);
}
