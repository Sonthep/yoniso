/**
 * Thinking-pattern catalogue (Phase 2, plan §8 and §13.8).
 *
 * Common reasoning pitfalls and cognitive biases the AI may point to in an
 * answer. They describe *reasoning in a piece of text*, never the person.
 * Each maps to the path that best practises its antidote, and carries a
 * self-check question so learners can catch it themselves (metacognition).
 * Descriptions are short educational summaries, not citations.
 */
import type { ModuleId } from './content';

export const patternIds = [
  'hasty_generalization',
  'correlation_causation',
  'single_cause',
  'confirmation_bias',
  'unstated_assumption',
  'fact_opinion_mix',
  'false_dichotomy',
  'appeal_to_popularity',
  'appeal_to_authority',
  'overconfidence',
  'ignoring_context',
  'ignoring_stakeholders',
] as const;
export type PatternId = (typeof patternIds)[number];

export const patternCatalog: Record<
  PatternId,
  { th: string; en: string; about: [string, string]; check: [string, string]; module: ModuleId }
> = {
  hasty_generalization: {
    th: 'ด่วนสรุปจากข้อมูลน้อย',
    en: 'Hasty generalisation',
    about: ['สรุปภาพรวมจากตัวอย่างไม่กี่กรณี', 'Drawing a broad conclusion from a few cases.'],
    check: [
      'ข้อมูลที่มีพอจะสรุปได้กว้างขนาดนี้หรือยัง มีกรณีที่ขัดแย้งไหม?',
      'Is there enough data for a claim this broad? Any counter-examples?',
    ],
    module: 'analytical',
  },
  correlation_causation: {
    th: 'สับสนความสัมพันธ์กับเหตุและผล',
    en: 'Correlation taken as causation',
    about: [
      'เห็นสองสิ่งเกิดพร้อมกันแล้วสรุปว่าสิ่งหนึ่งเป็นเหตุของอีกสิ่ง',
      'Concluding that one thing causes another because they occur together.',
    ],
    check: [
      'มีปัจจัยอื่นที่เปลี่ยนไปพร้อมกันไหม และจะตรวจสอบได้อย่างไร?',
      'What else changed at the same time, and how could you test it?',
    ],
    module: 'causal',
  },
  single_cause: {
    th: 'มองเหตุเพียงเหตุเดียว',
    en: 'Single-cause thinking',
    about: [
      'อธิบายผลด้วยเหตุเดียว ทั้งที่มักมีหลายเหตุปัจจัยร่วมกัน',
      'Explaining an outcome by one cause when several conditions usually combine.',
    ],
    check: [
      'ถ้าไม่มีเหตุนี้ ผลยังเกิดได้ไหม มีเงื่อนไขอื่นร่วมด้วยหรือไม่?',
      'Could the outcome happen without this cause? What other conditions contribute?',
    ],
    module: 'causal',
  },
  confirmation_bias: {
    th: 'เลือกเห็นแต่หลักฐานที่ตรงกับความเชื่อ',
    en: 'Confirmation bias',
    about: [
      'ให้น้ำหนักกับหลักฐานที่สนับสนุนความคิดเดิม และมองข้ามหลักฐานที่ขัดแย้ง',
      'Favouring evidence that supports an existing view and overlooking what contradicts it.',
    ],
    check: [
      'หลักฐานแบบไหนที่จะทำให้คุณเปลี่ยนใจ และคุณได้มองหามันหรือยัง?',
      'What evidence would change your mind, and have you looked for it?',
    ],
    module: 'learning',
  },
  unstated_assumption: {
    th: 'สมมติฐานที่ไม่ได้ระบุ',
    en: 'Unstated assumption',
    about: [
      'ข้อสรุปพึ่งพาสมมติฐานที่ไม่ได้พูดออกมาและยังไม่ได้ตรวจสอบ',
      'The conclusion relies on an unspoken, unchecked premise.',
    ],
    check: [
      'ข้อสรุปนี้จะจริงได้ ต้องมีอะไรเป็นจริงก่อนบ้าง?',
      'For this conclusion to hold, what else must be true?',
    ],
    module: 'analytical',
  },
  fact_opinion_mix: {
    th: 'ปนข้อเท็จจริงกับความคิดเห็น',
    en: 'Fact and opinion mixed',
    about: [
      'นำเสนอการตีความหรือความรู้สึกราวกับเป็นข้อเท็จจริง',
      'Presenting an interpretation or feeling as if it were a fact.',
    ],
    check: [
      'ส่วนไหนสังเกตหรือวัดได้ และส่วนไหนเป็นการตีความของคุณ?',
      'Which parts could be observed or measured, and which are your interpretation?',
    ],
    module: 'analytical',
  },
  false_dichotomy: {
    th: 'มองเห็นเพียงสองทางเลือก',
    en: 'False dichotomy',
    about: [
      'จำกัดทางเลือกไว้สองทาง ทั้งที่อาจมีทางอื่นหรือทางกลาง',
      'Framing a choice as two options when others or a middle path exist.',
    ],
    check: [
      'มีทางเลือกที่สาม การผสม หรือการเลื่อนเวลาที่ยังไม่ได้พิจารณาไหม?',
      'Is there a third option, a combination, or a change of timing you have not considered?',
    ],
    module: 'practical',
  },
  appeal_to_popularity: {
    th: 'ถือว่าความนิยมคือความถูกต้อง',
    en: 'Appeal to popularity',
    about: [
      'สรุปว่าสิ่งใดดีหรือจริงเพราะคนส่วนมากเชื่อหรือใช้',
      'Treating something as good or true because many people accept it.',
    ],
    check: [
      'ถ้าไม่มีใครนิยมเลย คุณจะใช้เกณฑ์อะไรตัดสินคุณภาพ?',
      'If no one liked it, what criteria would you use to judge its quality?',
    ],
    module: 'analytical',
  },
  appeal_to_authority: {
    th: 'เชื่อเพราะผู้พูด ไม่ใช่เพราะหลักฐาน',
    en: 'Appeal to authority',
    about: [
      'ยอมรับข้อเสนอเพราะสถานะของผู้พูด โดยไม่พิจารณาหลักฐาน',
      'Accepting a claim because of who said it rather than the evidence.',
    ],
    check: [
      'หลักฐานที่สนับสนุนคืออะไร และผู้รู้คนอื่นเห็นตรงกันไหม?',
      'What evidence supports it, and do other experts agree?',
    ],
    module: 'learning',
  },
  overconfidence: {
    th: 'มั่นใจเกินหลักฐาน',
    en: 'Overconfidence',
    about: [
      'แสดงความแน่นอนมากกว่าที่หลักฐานรองรับ',
      'Expressing more certainty than the evidence supports.',
    ],
    check: [
      'คุณมั่นใจกี่เปอร์เซ็นต์ และอะไรที่ยังไม่รู้?',
      'How confident are you, in percent, and what do you not yet know?',
    ],
    module: 'learning',
  },
  ignoring_context: {
    th: 'ไม่คำนึงถึงบริบท',
    en: 'Ignoring context',
    about: [
      'ใช้หลักการหรือคำตอบเดียวกันโดยไม่พิจารณาเวลา สถานที่ หรือข้อจำกัด',
      'Applying one answer without weighing timing, place or constraints.',
    ],
    check: [
      'คำตอบนี้ยังเหมาะไหมถ้าเวลา ทรัพยากร หรือสถานการณ์เปลี่ยนไป?',
      'Would this still fit if the timing, resources or situation changed?',
    ],
    module: 'practical',
  },
  ignoring_stakeholders: {
    th: 'มองข้ามผู้ได้รับผลกระทบ',
    en: 'Overlooking those affected',
    about: [
      'ตัดสินใจโดยไม่พิจารณาผลต่อคนอื่นที่เกี่ยวข้อง',
      'Deciding without considering the effect on others involved.',
    ],
    check: [
      'ใครได้รับผลกระทบบ้าง และพวกเขาจะมองเรื่องนี้อย่างไร?',
      'Who is affected, and how would they see this?',
    ],
    module: 'practical',
  },
};
