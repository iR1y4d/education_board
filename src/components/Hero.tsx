import { Button } from "@/components/ui/button";
// import { HERO_VIDEO } from "@/media";
import heroBg from "../../refrences/bg-1.png";
// import heroBg from "../../refrences/bg-1.png";
import bgEmpty from "../../refrences/bg-empty.png";
import bgMan from "../../refrences/bg.png";

const serif = { fontFamily: "var(--font-display)" };

export default function Hero() {
  return (
    <section className="sticky top-0 flex min-h-svh w-full flex-col overflow-hidden bg-background">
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

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pt-36 pb-40 text-center lg:mb-100 max-md:mb-60">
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
