"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  Headset,
  MessageCircle,
  Send,
  X,
} from "lucide-react";

type ContactMode = "contact" | "feedback" | null;

export default function FloatingWidgets() {
  const pathname = usePathname();
  const [contactMenuOpen, setContactMenuOpen] = useState(false);
  const [contactMode, setContactMode] = useState<ContactMode>(null);
  const [contactSent, setContactSent] = useState(false);
  const contactToggleRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openContact = (mode: Exclude<ContactMode, null>) => {
    returnFocusRef.current = contactToggleRef.current;
    setContactMode(mode);
    setContactSent(false);
    setContactMenuOpen(false);
  };

  useEffect(() => {
    if (!contactMode) return;

    const dialog = dialogRef.current;
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';
    dialog?.querySelector<HTMLElement>(focusableSelector)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setContactMode(null);
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusable = [...dialog.querySelectorAll<HTMLElement>(focusableSelector)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [contactMode]);

  useEffect(() => {
    if (contactSent) dialogRef.current?.querySelector<HTMLElement>(".form-success .button")?.focus();
  }, [contactSent]);

  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setContactSent(true);
  };

  return (
    <>
      {pathname !== "/assistant" && (
        <div className="floating-actions">
          <div className="floating-contact-wrap">
            {contactMenuOpen && (
              <div className="contact-menu z-50 bg-amber-200">
                <span className="contact-menu-title">كيف يمكننا مساعدتك؟</span>
                <button onClick={() => openContact("contact")} type="button"><Headset size={17} /><span>تواصل معنا</span></button>
                <button onClick={() => openContact("feedback")} type="button"><MessageCircle size={17} /><span>أرسل ملاحظاتك</span></button>
              </div>
            )}
            <button
              aria-expanded={contactMenuOpen}
              aria-label={contactMenuOpen ? "إغلاق خيارات التواصل" : "التواصل وإرسال الملاحظات"}
              className="floating-button contact-fab"
              onClick={() => setContactMenuOpen(!contactMenuOpen)}
              ref={contactToggleRef}
              type="button"
            >
              {contactMenuOpen ? <X aria-hidden="true" size={20} /> : <Headset aria-hidden="true" size={20} />}
              <span>{contactMenuOpen ? "إغلاق" : "تواصل معنا"}</span>
            </button>
          </div>
          <Link aria-label="اسأل مساعد وثيقتي" className="floating-button assistant-fab" href="/assistant" title="اسأل مساعد وثيقتي">
            <MessageCircle aria-hidden="true" size={20} />
            <span>سول وثيقتي</span>
            <span className="fab-pulse" />
          </Link>
        </div>
      )}

      {contactMode && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setContactMode(null);
        }}>
          <section aria-labelledby="contact-modal-title" aria-modal="true" className="contact-modal pt-12!" ref={dialogRef} role="dialog" tabIndex={-1}>
            <button aria-label="إغلاق النموذج" className="modal-close" onClick={() => setContactMode(null)} type="button"><X size={19} /></button>
            {contactSent ? (
              <div className="form-success">
                <h2 id="contact-modal-title">{contactMode === "contact" ? "شكراً لتواصلك معنا." : "شكراً لمشاركة رأيك."}</h2>
                <p>هذا نموذج تجريبي لا يرسل الرسائل أو يحتفظ بها. نقدّر مشاركتك معنا.</p>
                <button className="button button-primary mt-5!" onClick={() => setContactMode(null)} type="button">حسناً</button>
              </div>
            ) : (
              <>
                <span className="section-kicker">{contactMode === "contact" ? "نحن هنا للاستماع" : "رأيك يساعدنا على التطور"}</span>
                <h2 id="contact-modal-title">{contactMode === "contact" ? "تواصل معنا" : "أرسل ملاحظاتك"}</h2>
                <p className="form-intro">هذا نموذج تجريبي يعرض تأكيداً محلياً فقط، ولا يرسل رسالتك أو يخزنها.</p>
                <form className="contact-form" onSubmit={submitForm}>
                  {contactMode === "contact" ? (
                    <>
                      <label>الاسم<input autoComplete="name" name="name" placeholder="اكتب اسمك" required /></label>
                      <label>البريد الإلكتروني<input autoComplete="email" dir="ltr" name="email" placeholder="name@example.com" required type="email" /></label>
                    </>
                  ) : (
                    <label>نوع الملاحظة
                      <select defaultValue="suggestion" name="type">
                        <option value="suggestion">اقتراح</option><option value="issue">الإبلاغ عن مشكلة</option><option value="experience">مشاركة تجربة</option><option value="other">أخرى</option>
                      </select>
                    </label>
                  )}
                  <label>{contactMode === "contact" ? "الرسالة" : "ملاحظتك"}<textarea name="message" placeholder="اكتب رسالتك هنا..." required rows={4} /></label>
                  <button className="button button-primary form-submit" type="submit">{contactMode === "contact" ? "إرسال الرسالة" : "إرسال الملاحظة"} <Send size={15} /></button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
