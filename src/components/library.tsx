import { domains, modules } from '@/lib/content';
import { Heading, icons, type StartConfig, type T } from './shared';

export function Library({
  busy,
  t,
  start,
}: {
  busy: boolean;
  t: T;
  start: (config: StartConfig) => Promise<void>;
}) {
  return (
    <>
      <Heading
        eyebrow="WISDOM, WITH CONTEXT"
        title={t('คลังความรู้', 'Wisdom library')}
        subtitle={t(
          'แยกความหมายดั้งเดิมออกจากการประยุกต์ใช้ร่วมสมัย',
          'Original principles and modern applications, clearly distinguished.',
        )}
      />
      <div className="info-note">
        {t(
          'เนื้อหาเบื้องต้นจากข้อกำหนดโครงการ ยังไม่ได้ยืนยันแหล่งอ้างอิงทางวิชาการ จึงไม่ใช้เป็นฐาน RAG ที่ตรวจสอบแล้ว',
          'Initial project content. Source references are unverified; these entries are not a verified RAG corpus.',
        )}
      </div>
      <div className="library-list">
        {modules.map((m) => {
          const Icon = icons[m.icon];
          return (
            <article key={m.id} className="panel library-entry">
              <div className="library-icon">
                <Icon />
              </div>
              <div>
                <p className="eyebrow">{m.en}</p>
                <h2>{m.name}</h2>
                <span className="unverified">
                  {t('รอตรวจสอบแหล่งที่มา', 'Source verification pending')}
                </span>
                <h4>{t('ความหมายดั้งเดิม — สรุปเบื้องต้น', 'Original meaning — initial summary')}</h4>
                <p>{m.principle}</p>
                <h4>{t('การประยุกต์ร่วมสมัย', 'Modern application')}</h4>
                <p className="muted">{m.application}</p>
                <button
                  className="text-button gold"
                  disabled={busy}
                  onClick={() =>
                    start({
                      moduleId: m.id,
                      duration: 15,
                      domain: domains[0],
                      difficulty: 'beginner',
                      customProblem: '',
                    })
                  }
                >
                  {t('ฝึกใช้หลักการนี้', 'Practise this principle')}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
