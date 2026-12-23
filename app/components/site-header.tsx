"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Menu, X } from "lucide-react";
import BrandLogo from "./brand-logo";

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="الصفحة الرئيسية لوثيقتي" onClick={closeMenu}>
          <BrandLogo eager />
          <span className="brand-copy">
            <strong>وثيقتي</strong>
            <span lang="ar" dir="rtl">الوثائق والإجراءات الإدارية</span>
          </span>
        </Link>
        <button
          aria-controls="primary-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "إغلاق قائمة التنقل" : "فتح قائمة التنقل"}
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          type="button"
        >
          {menuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          <span>{menuOpen ? "إغلاق" : "القائمة"}</span>
        </button>
        <nav className={`main-nav${menuOpen ? " is-open" : ""}`} aria-label="التنقل الرئيسي" id="primary-navigation">
          <Link href="/" onClick={closeMenu}>الرئيسية</Link>
          <Link href="/documents" onClick={closeMenu}>قلب على وثيقة</Link>
          <Link href="/holidays" onClick={closeMenu}>العطل الرسمية</Link>
          <Link href="/about" onClick={closeMenu}>شكون حنا</Link>
          <Link className="nav-donate" href="/donate" onClick={closeMenu}>
            <Heart size={15} /> ساهم معنا
          </Link>
        </nav>
      </div>
    </header>
  );
}
