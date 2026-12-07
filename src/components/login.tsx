import { useState } from 'react';
import { Compass, Leaf, Play } from 'lucide-react';
import { Mandala } from './shared';

export function Login({
  demo,
  busy,
  error,
  notice,
  onSubmit,
}: {
  demo: boolean;
  busy: boolean;
  error: string;
  notice: string;
  onSubmit: (action: string, input: Record<string, unknown>) => void;
}) {
  const [signup, setSignup] = useState(false);
  return (
    <div className="login-page">
      <section className="login-story">
        <a className="brand">
          <span className="brand-mark">
            <Leaf />
          </span>
          <span>
            YONISO<small>THE ART OF THINKING</small>
          </span>
        </a>
        <div>
          <p className="eyebrow">A LITTLE PRACTICE. A WISER YOU.</p>
          <h1>
            ฝึกความคิด
            <br />
            <em>บ่มเพาะปัญญา</em>
          </h1>
          <p>
            พื้นที่สงบสำหรับสำรวจความคิด ตั้งคำถาม
            <br />
            และเติบโตด้วยความเข้าใจของคุณเอง
          </p>
        </div>
        <Mandala />
        <small>TRAIN YOUR MIND. CULTIVATE YOUR WISDOM.</small>
      </section>
      <section className="login-form">
        <span className="icon-tile">
          <Compass size={28} />
        </span>
        <p className="eyebrow">WELCOME TO YOUR PRACTICE</p>
        <h2>{signup ? 'เริ่มเส้นทางของคุณ' : 'ยินดีต้อนรับสู่ YONISO'}</h2>
        <p className="muted">ทุกคำถามที่ดี คือจุดเริ่มต้นของความเข้าใจ</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="info-note" role="status">
            {notice}
          </p>
        )}
        {demo ? (
          <>
            <div className="info-note">
              <strong>โหมดพัฒนาในเครื่อง</strong>
              <p>
                ข้อมูลบันทึกจริงใน SQLite ส่วน AI เป็นโหมดจำลองเมื่อยังไม่มี API key
                ไม่ใช่ระบบประเมินปัญญาที่ผ่านการรับรอง
              </p>
            </div>
            <button className="primary full" disabled={busy} onClick={() => onSubmit('demo', {})}>
              <Play size={17} />
              {busy ? 'กำลังเริ่มต้น…' : 'เข้าสู่พื้นที่ฝึกส่วนตัว'}
            </button>
            <small className="muted">สร้างตัวตนเฉพาะเบราว์เซอร์นี้ ไม่ใช้บัญชีร่วม</small>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              onSubmit(signup ? 'signup' : 'signin', {
                email: form.get('email'),
                password: form.get('password'),
              });
            }}
          >
            <label>
              อีเมล
              <input name="email" type="email" autoComplete="email" required maxLength={254} />
            </label>
            <label>
              รหัสผ่าน
              <input
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
              />
            </label>
            <button className="primary full" disabled={busy}>
              {busy ? 'กำลังดำเนินการ…' : signup ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
            </button>
            <button type="button" className="text-button" onClick={() => setSignup(!signup)}>
              {signup ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครสมาชิก'}
            </button>
          </form>
        )}
        <p className="login-note">
          “เราไม่ได้สร้าง AI ที่คิดแทนมนุษย์
          <br />
          แต่สร้างพื้นที่ให้มนุษย์ได้ฝึกคิดด้วยตนเอง”
        </p>
      </section>
    </div>
  );
}
