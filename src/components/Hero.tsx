import { Button } from "@/components/ui/button";
import { HERO_VIDEO } from "@/media";

const LINKS = ["Home", "Studio", "About", "Journal", "Reach Us"];
const serif = { fontFamily: "'Instrument Serif', serif" };

export default function Hero() {
  return (
    <section className="relative flex min-h-screen w-full flex-col overflow-hidden bg-background">
      <video className="absolute inset-0 z-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay loop muted playsInline />

      <nav className="relative z-10 mx-auto flex w-full max-w-7xl flex-row items-center justify-between px-8 py-6">
        <a href="#" className="text-3xl tracking-tight text-foreground" style={serif}>
          Velorah<sup className="text-xs">®</sup>
        </a>
        <div className="hidden items-center gap-8 md:flex">
          {LINKS.map((l, i) => (
            <a key={l} href="#" className={`text-sm transition-colors hover:text-foreground ${i === 0 ? "text-foreground" : "text-muted-foreground"}`}>
              {l}
            </a>
          ))}
        </div>
        <Button className="px-6 py-2.5 text-sm">Begin Journey</Button>
      </nav>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pt-32 pb-40 py-[90px] text-center">
        <h1 className="animate-fade-rise max-w-7xl text-5xl font-normal leading-[0.95] tracking-[-2.46px] text-foreground sm:text-7xl md:text-8xl" style={serif}>
          Where <em className="not-italic text-muted-foreground">dreams</em> rise{" "}
          <em className="not-italic text-muted-foreground">through the silence.</em>
        </h1>
        <p className="animate-fade-rise-delay mt-8 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          We're designing tools for deep thinkers, bold creators, and quiet rebels. Amid the chaos, we build digital spaces for sharp focus and inspired work.
        </p>
        <Button className="animate-fade-rise-delay-2 mt-12 px-14 py-5 text-base">Begin Journey</Button>
      </div>
    </section>
  );
}
