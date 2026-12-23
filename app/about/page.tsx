import Link from "next/link";
import { ArrowLeft, BookOpenCheck, HeartHandshake, ShieldCheck } from "lucide-react";

const principles = [
  { icon: BookOpenCheck, title: "ماذا نقدّم", text: "نجمع معلومات الوثائق والإجراءات الإدارية في مكان واحد، لتعرف من أين تبدأ." },
  { icon: HeartHandshake, title: "لماذا أطلقنا وثيقتي", text: "قد يكون التعامل مع الإجراءات مرهقاً. نساعدك على فهم الخطوات الأولى ببساطة." },
  { icon: ShieldCheck, title: "كيف تعمل المنصة", text: "تصفّح الإجراءات، واستعدّ لطلبك، ثم أكّد المتطلبات الحالية لدى الجهة المختصة." },
];

export default function AboutPage() {
  return (
    <div className="content-page">
      <section className="content-hero about-hero">
        <div className="content-hero-pattern" aria-hidden="true" />
        <div className="section-container content-hero-inner">
          <span className="section-kicker">عن وثيقتي</span>
          <h1>طريق أوضح<br /><span>لإجراءاتك الإدارية.</span></h1>
          <p>تساعد وثيقتي المواطنين في المغرب على فهم الإجراءات الإدارية وتجهيز وثائقهم وتوفير الوقت.</p>
          <Link className="button button-primary" href="/documents">تصفّح الإجراءات <ArrowLeft size={17} /></Link>
        </div>
        <div className="about-seal" aria-hidden="true">وثيقتي<br /><span>✳</span><small>بكل وضوح</small></div>
      </section>
      <section className="section-container principles-section">
        <div className="section-heading">
          <div><span className="section-kicker">نهجنا</span><h2>معلومات مفيدة، بسيطة، وواضحة.</h2><p>هدفنا أن تساعدك المعلومات على الاستعداد دون أن تربكك.</p></div>
        </div>
        <div className="principle-grid">
          {principles.map(({ icon: Icon, title, text }, index) => (
            <article className="principle-card" key={title}>
              <span className="principle-index">0{index + 1}</span>
              <span className="principle-icon"><Icon size={22} /></span>
              <h3>{title}</h3><p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="official-reminder">
        <div className="section-container reminder-inner">
          <ShieldCheck size={22} />
          <div><h2>دليل إرشادي وليس مصدراً رسمياً.</h2><p>قد تتغير الإجراءات والوثائق المطلوبة والرسوم. تحقّق من أحدث المعلومات لدى الإدارة المختصة قبل تقديم طلبك.</p></div>
        </div>
      </section>
    </div>
  );
}
