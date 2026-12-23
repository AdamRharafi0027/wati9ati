import Link from "next/link";
import { ArrowLeft, Heart, Sparkles } from "lucide-react";

export default function DonatePage() {
  return (
    <div className="content-page donate-page">
      <section className="donate-card section-container">
        <div className="donate-decoration" aria-hidden="true"><span>✳</span><span>✳</span><span>✳</span></div>
        <span className="donate-heart"><Heart size={23} /></span>
        <span className="section-kicker">ساهم في نشر الوضوح</span>
        <h1>ساعدنا على جعل<br />خطواتك أسهل.</h1>
        <p>وثيقتي مشروع معلوماتي مجتمعي مستقل. دعمك يشجّعنا على تطوير أدلة واضحة ومتاحة للجميع.</p>
        <div className="donate-notice"><Sparkles size={17} /><span>هذه النسخة التجريبية لا تعالج المدفوعات. سنعلن عن طرق المساهمة عند توفرها.</span></div>
        <a className="button button-primary" href="mailto:hello@wati9ati.ma?subject=%D8%AF%D8%B9%D9%85%20%D9%88%D8%AB%D9%8A%D9%82%D8%AA%D9%8A">تواصل معنا لدعم المشروع <ArrowLeft size={17} /></a>
        <Link className="donate-back" href="/">العودة إلى الرئيسية</Link>
      </section>
    </div>
  );
}
