import { useState } from 'react';
import { Play } from 'lucide-react';
import { domains, modules } from '@/lib/content';
import { Heading, icons, type Lang, type StartConfig, type T } from './shared';

export function Training({
  busy,
  start,
  t,
  lang,
}: {
  busy: boolean;
  start: (input: StartConfig) => Promise<void>;
  t: T;
  lang: Lang;
}) {
  const [moduleId, setModule] = useState('analytical');
  const [duration, setDuration] = useState(30);
  const [domain, setDomain] = useState(domains[0]);
  const [difficulty, setDifficulty] = useState('beginner');
  const [customProblem, setCustom] = useState('');
  return (
    <>
      <Heading
        eyebrow="TRAIN YOUR MIND"
        title={t('วันนี้ อยากสำรวจความคิดด้านไหน?', 'What would you like to explore?')}
        subtitle={t(
          'เลือกหลักการ บริบท และเวลาที่เหมาะกับคุณ',
          'Choose a principle, a context, and a pace that fits your day.',
        )}
      />
      <div className="training-layout">
        <div className="training-modules">
          {modules.map((m) => {
            const Icon = icons[m.icon];
            return (
              <button
                className={`training-option ${moduleId === m.id ? 'selected' : ''}`}
                onClick={() => setModule(m.id)}
                key={m.id}
              >
                <span className="icon-tile">
                  <Icon />
                </span>
                <span>
                  <span className="eyebrow">{m.en}</span>
                  <strong>{m.name}</strong>
                  <span className="muted">{m.description}</span>
                </span>
                <span className="radio">{moduleId === m.id && <span />}</span>
              </button>
            );
          })}
        </div>
        <form
          className="panel training-config"
          onSubmit={(e) => {
            e.preventDefault();
            start({ moduleId, duration, domain, difficulty, customProblem });
          }}
        >
          <h3>{t('จัดเวลาสำหรับความคิด', 'Make time for your mind')}</h3>
          <p className="muted">
            {t(
              'เวลาที่เลือกเป็นกรอบการฝึก คุณสามารถใช้เวลาตามต้องการ',
              'The selected time is a guide. Move at your own pace.',
            )}
          </p>
          <label>{t('ระยะเวลา', 'Duration')}</label>
          <div className="duration-options">
            {[10, 15, 30, 60].map((n) => (
              <button
                type="button"
                className={duration === n ? 'selected' : ''}
                key={n}
                onClick={() => setDuration(n)}
              >
                {n}
                <small>{t('นาที', 'min')}</small>
              </button>
            ))}
          </div>
          <label>
            {t('บริบทที่สนใจ', 'Your context')}
            <select value={domain} onChange={(e) => setDomain(e.target.value)}>
              {domains.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            {t('ระดับความท้าทาย', 'Challenge level')}
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="beginner">{t('เริ่มต้นสำรวจ', 'Beginner')}</option>
              <option value="intermediate">{t('ฝึกประยุกต์ใช้', 'Intermediate')}</option>
              <option value="advanced">{t('วิเคราะห์เชิงลึก', 'Advanced')}</option>
            </select>
          </label>
          <label>
            {t('นำปัญหาของคุณมาฝึก (ไม่บังคับ)', 'Bring your own situation (optional)')}
            <textarea
              rows={3}
              value={customProblem}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={3000}
              placeholder={t(
                'เรื่องอะไรที่คุณอยากทำความเข้าใจให้ดีขึ้น?',
                'What would you like to understand better?',
              )}
            />
          </label>
          <button className="primary full" disabled={busy}>
            <Play size={16} />
            {busy ? t('กำลังเตรียมบทฝึก…', 'Preparing…') : t('เริ่มพื้นที่ฝึกของฉัน', 'Begin my practice')}
          </button>
          <small className="muted">
            {lang === 'th'
              ? 'ตอบด้วยตนเองก่อนรับคำใบ้ ไม่มีคำตอบที่ต้องสมบูรณ์แบบ'
              : 'Try your own reasoning before asking for a hint.'}
          </small>
        </form>
      </div>
    </>
  );
}
