import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const LINKS: { label: string; href: string }[] = [
  { label: "الرئيسية", href: "#home" },
  { label: "المساحة", href: "#learn" },
  { label: "المناهج", href: "#courses" },
  { label: "المقالات", href: "#courses" },
  { label: "تواصل معنا", href: "#home" },
];
const serif = { fontFamily: "var(--font-display)" };

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [overDark, setOverDark] = useState(false);

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 36);
      const courses = document.getElementById("courses");
      if (courses) {
        setOverDark(courses.getBoundingClientRect().top <= 72);
      } else {
        setOverDark(false);
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    const mq = matchMedia("(min-width: 768px)");
    const onMq = () => mq.matches && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [menuOpen]);

  const navigate = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMenuOpen(false);
    if (href === "#home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.querySelector(href);
    target?.scrollIntoView({ behavior: "smooth" });
  };

  const isDark = overDark && !menuOpen;
  const barBg = menuOpen
    ? "bg-transparent"
    : !scrolled
      ? "bg-transparent"
      : isDark
        ? "bg-[#002235]/80 backdrop-blur-md border-b border-white/10"
        : "bg-[#f4f3ef]/80 backdrop-blur-md border-b border-[#011627]/10";

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${barBg}`}>
        <nav className="mx-auto flex w-full max-w-7xl flex-row items-center justify-between px-6 py-4 md:px-8 md:py-5">
          <a
            href="#home"
            onClick={(e) => navigate(e, "#home")}
            className={`text-3xl transition-colors ${isDark ? "text-white" : "text-[#011627]"}`}
            style={serif}
          >
            فيلورا<sup className="text-xs">®</sup>
          </a>

          <div className="hidden items-center gap-8 md:flex">
            {LINKS.map((l, i) => (
              <a
                key={l.label}
                href={l.href}
                onClick={(e) => navigate(e, l.href)}
                className={`text-2xl transition-colors ${
                  isDark
                    ? i === 0
                      ? "text-white"
                      : "text-white/70 hover:text-white"
                    : i === 0
                      ? "text-[#010736]"
                      : "text-[#011627]/65 hover:text-[#010736]"
                }`}
              >
                {l.label}
              </a>
            ))}
          </div>

          <Button
            variant="solid"
            className={`hidden px-6 py-2.5 text-sm transition-colors md:inline-flex ${
              isDark
                ? "bg-white text-[#010736] hover:bg-white/90"
                : "bg-[#010736] text-white hover:bg-[#313C6E]"
            }`}
          >
            ابدأ معانا
          </Button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className={`relative z-50 grid h-11 w-11 cursor-pointer place-items-center rounded-full transition-colors md:hidden ${
              isDark ? "text-white hover:bg-white/10" : "text-[#011627] hover:bg-[#011627]/10"
            }`}
          >
            <span className="sr-only">{menuOpen ? "إغلاق القائمة" : "فتح القائمة"}</span>
            <span className="relative flex h-5 w-6 flex-col justify-between">
              <span className={`block h-[2px] w-full rounded-full bg-current transition-transform duration-300 ${menuOpen ? "translate-y-[9px] rotate-45" : ""}`} />
              <span className={`block h-[2px] w-full rounded-full bg-current transition-opacity duration-200 ${menuOpen ? "opacity-0" : ""}`} />
              <span className={`block h-[2px] w-full rounded-full bg-current transition-transform duration-300 ${menuOpen ? "-translate-y-[9px] -rotate-45" : ""}`} />
            </span>
          </button>
        </nav>
      </header>

      {/* Mobile menu overlay */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="القائمة الرئيسية"
        className={`fixed inset-0 z-[45] flex flex-col justify-between bg-[#f8f7f4]/98 px-8 pb-10 pt-28 backdrop-blur-md transition-all duration-300 md:hidden ${
          menuOpen ? "pointer-events-auto visible opacity-100" : "pointer-events-none invisible opacity-0"
        }`}
        aria-hidden={!menuOpen}
      >
        <div className="flex flex-col gap-6">
          {LINKS.map((l, i) => (
            <a
              key={l.label}
              href={l.href}
              tabIndex={menuOpen ? 0 : -1}
              onClick={(e) => navigate(e, l.href)}
              className={`border-b border-[#011627]/10 pb-4 text-4xl transition-colors hover:text-[#313C6E] ${
                i === 0 ? "text-[#010736]" : "text-[#011627]/75"
              }`}
              style={serif}
            >
              {l.label}
            </a>
          ))}
        </div>
        <Button
          variant="solid"
          tabIndex={menuOpen ? 0 : -1}
          onClick={() => setMenuOpen(false)}
          className="w-full bg-[#010736] py-4 text-lg text-white hover:bg-[#313C6E]"
        >
          ابدأ معانا
        </Button>
      </div>
    </>
  );
}
