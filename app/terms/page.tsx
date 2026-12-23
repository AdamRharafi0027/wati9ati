import Link from "next/link";

export default function TermsPage() {
  return (
    <article className="section-container legal-page">
      <span className="section-kicker">استخدام وثيقتي</span>
      <h1>شروط الاستخدام</h1>
      <p className="legal-updated">شروط النسخة التجريبية · معلومات عامة فقط</p>
      <h2>معلومات مستقلة</h2>
      <p>وثيقتي مشروع معلوماتي مستقل، وليست موقعاً حكومياً ولا تصدر قرارات قانونية أو إدارية.</p>
      <h2>تحقّق قبل اتخاذ أي إجراء</h2>
      <p>قد لا تكون الأمثلة وإجابات المساعد في هذه النسخة التجريبية كاملة أو محدّثة. تحقّق دائماً من المتطلبات والرسوم والإجراءات لدى الجهة الرسمية المختصة.</p>
      <p><Link href="/">العودة إلى الرئيسية</Link></p>
    </article>
  );
}
