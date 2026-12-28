import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
// import { HERO_VIDEO } from "@/media";
import heroBg from "../../refrences/bg-1.png";
// import heroBg from "../../refrences/bg-1.png";
import bgEmpty from "../../refrences/bg-empty.png";
import bgMan from "../../refrences/bg.png";

const LINKS = ["الرئيسية", "المساحة", "عنّا", "المقالات", "تواصل معنا"];
const serif = { fontFamily: "var(--font-display)" };

export default function Hero() {
  const [menuOpen, setMenuOpen] = useState(false);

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

  return (
    <section className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background">
      {/* <video className="absolute inset-0 z-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay loop muted playsInline /> */}
      <img className="absolute inset-0 z-0 h-full w-full object-cover" src={heroBg} alt="" />
      {/* <img className="absolute inset-0 z-0 h-full w-full object-cover" src={heroBg} alt="" /> */}
      <img className="absolute inset-0 z-0 h-full w-full object-cover" src={bgEmpty} alt="" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-[1] -translate-x-1/2 md:left-[4%] md:translate-x-0">
        <img
          className="animate-man-rise h-[48svh] w-auto max-w-[92vw] select-none object-contain object-bottom sm:h-[58svh] md:h-[70svh] lg:h-[70svh]"
          src={bgMan}
          alt=""
        />
      </div>

      <nav className={`relative mx-auto flex w-full max-w-7xl flex-row items-center justify-between px-8 py-6 ${menuOpen ? "z-50" : "z-10"}`}>
        <a href="#" className="text-3xl text-[#011627]" style={serif}>
          فيلورا<sup className="text-xs">®</sup>
        </a>
        <div className="hidden items-center gap-8 md:flex">
          {LINKS.map((l, i) => (
            <a key={l} href="#" className={`text-2xl transition-colors hover:text-[#010736] ${i === 0 ? "text-[#010736]" : "text-[#011627]/65"}`}>
              {l}
            </a>
          ))}
        </div>
        <Button variant="solid" className="hidden bg-[#010736] px-6 py-2.5 text-sm text-white hover:bg-[#313C6E] md:inline-flex">ابدأ معانا</Button>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          className="relative z-50 grid h-11 w-11 cursor-pointer place-items-center rounded-full text-[#011627] transition-colors hover:bg-[#011627]/10 md:hidden"
        >
          <span className="sr-only">{menuOpen ? "إغلاق القائمة" : "فتح القائمة"}</span>
          <span className="relative flex h-5 w-6 flex-col justify-between">
            <span className={`block h-[2px] w-full rounded-full bg-current transition-transform duration-300 ${menuOpen ? "translate-y-[9px] rotate-45" : ""}`} />
            <span className={`block h-[2px] w-full rounded-full bg-current transition-opacity duration-200 ${menuOpen ? "opacity-0" : ""}`} />
            <span className={`block h-[2px] w-full rounded-full bg-current transition-transform duration-300 ${menuOpen ? "-translate-y-[9px] -rotate-45" : ""}`} />
          </span>
        </button>
      </nav>

      {/* Mobile menu overlay */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="القائمة الرئيسية"
        className={`fixed inset-0 z-40 flex flex-col justify-between bg-[#f8f7f4]/98 px-8 pb-10 pt-28 backdrop-blur-md transition-all duration-300 md:hidden ${menuOpen ? "pointer-events-auto visible opacity-100" : "pointer-events-none invisible opacity-0"}`}
        aria-hidden={!menuOpen}
      >
        <div className="flex flex-col gap-6">
          {LINKS.map((l, i) => (
            <a
              key={l}
              href="#"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setMenuOpen(false)}
              className={`border-b border-[#011627]/10 pb-4 text-4xl transition-colors hover:text-[#313C6E] ${i === 0 ? "text-[#010736]" : "text-[#011627]/75"}`}
              style={serif}
            >
              {l}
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

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pt-32 pb-40 py-[90px] text-center lg:mb-100 max-md:mb-60">
        <h1 className="animate-fade-rise max-w-7xl text-5xl font-normal leading-[1.2] text-[#011627] sm:text-7xl md:text-8xl" style={serif}>
          خطـوة بخطـوة، <em className="not-italic text-[#313C6E]">من أول ســؤال</em>{" "}
          <em className="not-italic text-[#313C6E]">لآخــــر امتحــــان</em>
        </h1>
        <p className="animate-fade-rise-delay mt-8 max-w-2xl text-base leading-relaxed text-[#011627]/80 sm:text-lg">
          من شرح الدروس وحلّ التمارين، إلى الاختبارات والاستعداد للامتحانات... كل اللي تحتاجه في رحلتك الدراسية هنا. تعلّم على راحتك، وبالسرعة اللي تناسبك
        </p>
        <Button variant="solid" className="animate-fade-rise-delay-2 mt-12 bg-[#010736] px-14 py-5 text-base text-white hover:bg-[#313C6E]">ابدأ معانا</Button>
      </div>
    </section>
  );
}
