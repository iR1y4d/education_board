import { Button } from "@/components/ui/button";
// import { HERO_VIDEO } from "@/media";
import heroBg from "../../refrences/bg-1.png";

const LINKS = ["الرئيسية", "المساحة", "عنّا", "المقالات", "تواصل معنا"];
const serif = { fontFamily: "var(--font-display)" };

export default function Hero() {
  return (
    <section className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background">
      {/* <video className="absolute inset-0 z-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay loop muted playsInline /> */}
      <img className="absolute inset-0 z-0 h-full w-full object-cover" src={heroBg} alt="" />

      <nav className="relative z-10 mx-auto flex w-full max-w-7xl flex-row items-center justify-between px-8 py-6">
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
        <Button variant="solid" className="bg-[#010736] px-6 py-2.5 text-sm text-white hover:bg-[#313C6E]">ابدأ رحلتك</Button>
      </nav>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pt-32 pb-40 py-[90px] text-center">
        <h1 className="animate-fade-rise max-w-7xl text-5xl font-normal leading-[1.2] text-[#011627] sm:text-7xl md:text-8xl" style={serif}>
          حيث تنمو <em className="not-italic text-[#313C6E]">الأحلام</em>{" "}
          <em className="not-italic text-[#313C6E]">وسط الهدوء.</em>
        </h1>
        <p className="animate-fade-rise-delay mt-8 max-w-2xl text-base leading-relaxed text-[#011627]/80 sm:text-lg">
          نصمّم أدوات للمفكّرين بعمق، والمبدعين الجريئين، وأصحاب الرؤى الهادئة. وسط الضجيج، نبني مساحات رقمية لتركيزٍ حاد وعملٍ مُلهم.
        </p>
        <Button variant="solid" className="animate-fade-rise-delay-2 mt-12 bg-[#010736] px-14 py-5 text-base text-white hover:bg-[#313C6E]">ابدأ رحلتك</Button>
      </div>
    </section>
  );
}
