import { Download, Trash2 } from 'lucide-react';
import type { UserData } from '@/lib/schemas';
import { Heading, type T } from './shared';

export function SettingsPanel({
  email,
  demo,
  data,
  busy,
  light,
  t,
  onToggleTheme,
  onToggleLang,
  onDeleteData,
}: {
  email: string;
  demo: boolean;
  data: UserData;
  busy: boolean;
  light: boolean;
  t: T;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onDeleteData: () => void;
}) {
  function exportData() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yoniso-export.json';
    a.click();
    URL.revokeObjectURL(url);
  }
  function confirmDelete() {
    const typed = window.prompt(
      t(
        'พิมพ์ DELETE เพื่อลบข้อมูลการฝึกและบันทึกทั้งหมด (ไม่ลบบัญชี Auth)',
        'Type DELETE to remove all learning data (not your Auth account)',
      ),
    );
    if (typed === 'DELETE') onDeleteData();
  }
  return (
    <>
      <Heading
        eyebrow="MAKE SPACE FOR YOURSELF"
        title={t('ตั้งค่าและข้อมูลส่วนตัว', 'Settings & privacy')}
        subtitle={t(
          'คุณเป็นเจ้าของบันทึกและเส้นทางการเรียนรู้ของคุณ',
          'Your reflections and learning journey belong to you.',
        )}
      />
      <section className="panel settings-panel">
        <h3>{t('บัญชีผู้ใช้', 'Your identity')}</h3>
        <p>{email}</p>
        <p className="muted">
          {demo
            ? t(
                'บัญชีพัฒนาใช้คุกกี้เฉพาะเบราว์เซอร์ เมื่อล้างคุกกี้หรือออกจากระบบ จะเข้าไม่ถึงข้อมูลเดิม กรุณาส่งออกก่อน',
                'Local identity is tied to this browser cookie. Clearing it or signing out loses access to the identity; export your data first.',
              )
            : t('ยืนยันตัวตนด้วย Supabase Auth', 'Authenticated with Supabase Auth')}
        </p>
        <hr />
        <h3>{t('การแสดงผล', 'Appearance')}</h3>
        <div className="button-row">
          <button className="secondary" onClick={onToggleTheme}>
            {light ? t('เปลี่ยนเป็นธีมมืด', 'Use dark theme') : t('เปลี่ยนเป็นธีมสว่าง', 'Use light theme')}
          </button>
          <button className="secondary" onClick={onToggleLang}>
            {t('English navigation', 'เมนูภาษาไทย')}
          </button>
        </div>
        <p className="muted">
          {t('บทฝึกและเนื้อหาหลักใช้ภาษาไทยในเวอร์ชันนี้', 'Practice content is in Thai in this version.')}
        </p>
        <hr />
        <h3>{t('ข้อมูลของคุณ', 'Your data')}</h3>
        <p className="muted">
          {t(
            'ส่งออก session บทสนทนา ผลประเมิน และบันทึกเป็น JSON',
            'Export sessions, conversations, assessments, and reflections as JSON.',
          )}
        </p>
        <div className="button-row">
          <button className="secondary" onClick={exportData}>
            <Download size={17} />
            {t('ส่งออกข้อมูล', 'Export data')}
          </button>
          <button className="danger" disabled={busy} onClick={confirmDelete}>
            <Trash2 size={17} />
            {t('ลบข้อมูลการเรียนรู้', 'Delete learning data')}
          </button>
        </div>
        <p className="muted">
          {t(
            'การลบบัญชี Supabase Auth ต้องดำเนินการผ่านผู้ดูแลระบบในเวอร์ชันนี้',
            'Auth account deletion requires an administrator in this version.',
          )}
        </p>
      </section>
    </>
  );
}
