import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import BrandLogo from "./brand-logo";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-pattern" aria-hidden="true" />
      <div className="footer-inner">
        <div className="footer-about">
          <Link className="brand footer-brand" href="/">
            <BrandLogo />
            <span className="brand-copy"><strong>وثيقتي</strong><span lang="ar" dir="rtl">معلوماتك الإدارية بوضوح</span></span>
          </Link>
          <p>دليل مبسّط يساعدك على فهم الإجراءات والوثائق الإدارية في المغرب.</p>
        </div>
        <div className="footer-links">
          <span className="footer-label">استكشف</span>
          <Link href="/">الرئيسية</Link>
          <Link href="/documents">قلب على وثيقة</Link>
          <Link href="/holidays">العطل الرسمية</Link>
          <Link href="/about">عن وثيقتي</Link>
        </div>
        <div className="footer-links">
          <span className="footer-label">روابط أخرى</span>
          <a href="mailto:hello@wati9ati.ma">تواصل معنا</a>
          <Link href="/donate">ساهم معنا <ArrowUpLeft size={13} /></Link>
          <Link href="/privacy">سياسة الخصوصية</Link>
          <Link href="/terms">شروط الاستخدام</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© وثيقتي. مشروع معلوماتي مجتمعي.</span>
        <span className="footer-star" aria-hidden="true">✳</span>
        <span>معلومات إرشادية مستقلة · تحقّق من الجهات الرسمية</span>
      </div>
	        <div className="footer-credit">
        Created with love by <span>majnaou</span>, <span>arharafi</span> &amp; <span>Mecha-RR</span>
      </div>

    </footer>
  );
}
