import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { COURSE_IMAGES } from "@/media";
import { COURSES } from "./courses";

/* cx, cy, delay(ms) of the ink blots that reveal the poster */
const BLOTS = [[150, 330, 0], [340, 600, 120], [250, 120, 220], [90, 760, 300], [400, 250, 360], [260, 860, 420], [230, 470, 180]];

type Props = { index: number; getRect: () => DOMRect | undefined; onClosed: () => void };

export default function CourseDetail({ index, getRect, onClosed }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const course = COURSES[index];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const inset = () => {
    const r = getRect();
    if (!r) return "inset(50% 50% 50% 50% round 3px)";
    return `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 3px)`;
  };

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    el.current!
      .animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: inset() }], {
        duration: reduced ? 1 : 850, easing: "cubic-bezier(.76,0,.18,1)", fill: "both",
      })
      .finished.then(onClosed, () => {});
  };

  useLayoutEffect(() => {
    const node = el.current!;
    closing.current = false;
    const anims = [
      node.animate([{ clipPath: inset() }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], {
        duration: reduced ? 1 : 1050, easing: "cubic-bezier(.76,0,.18,1)", fill: "both",
      }),
      ...Array.from(node.querySelectorAll("[data-line]")).map((line, i) =>
        line.animate([{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], {
          duration: reduced ? 1 : 900, delay: reduced ? 0 : 620 + i * 75, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both",
        })
      ),
    ];
    const circles = Array.from(node.querySelectorAll("circle"));
    const start = performance.now() - (reduced ? 5000 : 0);
    let raf = 0;
    const bleed = () => {
      const t = performance.now() - start - 520;
      circles.forEach((c, i) => {
        const k = Math.min(1, Math.max(0, (t - BLOTS[i][2]) / 1250));
        c.setAttribute("r", String(720 * (1 - (1 - k) ** 3)));
      });
      if (t < 1700) raf = requestAnimationFrame(bleed);
    };
    bleed();
    return () => {
      anims.forEach((a) => a.cancel());
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    el.current!.querySelector<HTMLButtonElement>("[data-close]")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const Line = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
    <div className="shrink-0 overflow-hidden">
      <div data-line className={className}>{children}</div>
    </div>
  );

  return createPortal(
    <div ref={el} role="dialog" aria-modal="true" aria-label={course.title} className="fixed inset-0 z-[60] overflow-y-auto bg-[#00283d] text-foreground">
      <Button data-close onClick={close} className="!absolute right-6 top-6 z-10 px-6 py-2.5 text-sm">Close</Button>
      <div className="flex min-h-full flex-col-reverse items-center justify-center gap-8 px-[7vw] py-20 md:flex-row md:gap-[6vw]">
        <div className="flex w-full max-w-[520px] flex-col gap-4">
          <Line className="text-xs uppercase tracking-[.22em] text-muted-foreground">{course.motto}</Line>
          <Line className="font-display pb-2 text-[clamp(44px,5.6vw,88px)] leading-[.98] tracking-[-1.5px]">{course.title}</Line>
          <Line className="text-sm text-muted-foreground">{course.subject} / {course.lessons} lessons</Line>
          <Line className="max-w-[42ch] text-[17px] leading-relaxed text-foreground/85">{course.synopsis}</Line>
          <Line className="font-display text-xl italic text-muted-foreground">Guided by your Velorah assistant.</Line>
          <Line className="pt-3 pb-1"><Button className="px-10 py-4">Begin Journey</Button></Line>
        </div>
        <svg viewBox="0 0 474 900" className="h-[46svh] w-[calc(46svh*474/900)] shrink-0 md:h-[78svh] md:w-[calc(78svh*474/900)]" aria-hidden="true">
          <defs>
            <filter id="inkFilter" x="-30%" y="-30%" width="160%" height="160%">
              <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="3" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="120" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <mask id="inkMask" maskUnits="userSpaceOnUse" x="0" y="0" width="474" height="900">
              <g filter="url(#inkFilter)">
                {BLOTS.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="0" fill="#fff" />)}
              </g>
            </mask>
          </defs>
          <image href={COURSE_IMAGES[index]} width="474" height="900" preserveAspectRatio="xMidYMid slice" mask="url(#inkMask)" />
        </svg>
      </div>
    </div>,
    document.body
  );
}
