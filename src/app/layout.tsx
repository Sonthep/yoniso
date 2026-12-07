import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'YONISO — The Art of Thinking',
  description: 'ฝึกความคิด บ่มเพาะปัญญา พัฒนาตนสู่ความเป็นบัณฑิต',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
