import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { COURSE_IMAGES } from "@/media";
import { COURSES } from "./courses";
import CourseDetail from "./CourseDetail";

const N = COURSES.length;
const COUNT = N * 3;
const P = 1400;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const START = 5;

/* mask-slide text swap */
function swap(box: HTMLElement, text: string, dir: number, instant: boolean) {
  const next = document.createElement("span");
  next.textContent = text;
  const old = Array.from(box.children) as HTMLElement[];
  box.appendChild(next);
  if (instant || !old.length) return old.forEach((o) => o.remove());
  const timing: KeyframeAnimationOptions = { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" };
  next.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: "translateY(0)" }], timing);
  old.forEach((o) => {
    const from = getComputedStyle(o).transform;
    o.animate([{ transform: from === "none" ? "translateY(0)" : from }, { transform: `translateY(${-dir * 105}%)` }], timing)
      .finished.then(() => o.remove(), () => {});
  });
}

export default function CourseShelf() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const tapes = useRef<(HTMLDivElement | null)[]>([]);
  const title = useRef<HTMLDivElement>(null);
  const motto = useRef<HTMLDivElement>(null);
  const meta = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const api = useRef({ go: (_i: number) => {}, step: (_d: number) => {}, click: (_v: number) => {} });
  const [detail, setDetail] = useState<number | null>(null);
  const detailRef = useRef<number | null>(null);
  detailRef.current = detail;

  const getRect = useCallback(
    () => tapes.current[N + (detailRef.current ?? 0)]?.querySelector(".cv")?.getBoundingClientRect(),
    []
  );

  useEffect(() => {
    const section = root.current!;
    const st = stage.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let s = START + N, active = -1, raf = 0, last = 0;
    let H = 400, W = 1200, ws = 70, d = 210, gap = 14, U = 520;
    let XS: number[] = [0];
    let target = START, dotIndex = START;
    let mx = 0, my = 0, tiltX = 0, tiltY = 0;
    let drag: { x: number; y: number; T: number; moved: boolean } | null = null;
    let justDragged = false;
    const lift = new Array(COUNT).fill(0);

    const measure = () => {
      W = st.clientWidth;
      H = probe.current!.offsetHeight;
      ws = (H * 142) / 840;
      d = (H * 600) / 900;
      gap = H * 0.035;
      U = H * (W < 768 ? 1.05 : 1.3);
      XS = [0];
      for (let u = 2, x = 0; u <= U * 3; u += 2) XS.push((x += 2 / (1 + (u / U) ** 1.6)));
    };

    /* jump to a course; wrapping past either end takes the short way round */
    const go = (i: number) => {
      const k = mod(i, N);
      s += k - i;
      target = k;
    };
    const current = () => Math.round(target);
    api.current = {
      go,
      step: (dir) => go(current() + dir),
      click: (v) => {
        if (justDragged) return;
        const r = mod(v - s + COUNT / 2, COUNT) - COUNT / 2;
        if (Math.abs(r) < 0.5) setDetail(mod(v, N));
        else go(current() + Math.round(r));
      },
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const ease = (k: number) => (reduced ? 1 : 1 - Math.exp(-k * dt));
      const T = N + (drag?.moved ? target : Math.round(target));
      s += (T - s) * ease(drag?.moved ? 18 : 5.2);

      const idx = mod(Math.round(s), N);
      if (idx !== active) {
        const dir = Math.sign(T - s) || 1;
        const c = COURSES[idx];
        const instant = reduced || active < 0;
        swap(title.current!, c.title, dir, instant);
        swap(motto.current!, c.motto, dir, instant);
        swap(meta.current!, `${c.lessons} ${c.lessons <= 10 ? "دروس" : "درساً"} — ${c.subject}`, dir, instant);
        active = idx;
      }

      /* timeline dot */
      const f = mod(s, N);
      const goal = f > N - 1 ? (f - (N - 1) < 0.5 ? N - 1 : 0) : f;
      dotIndex = Math.abs(goal - dotIndex) > 4 ? goal : dotIndex + (goal - dotIndex) * ease(14);
      dot.current!.style.left = `${(dotIndex / (N - 1)) * 100}%`;

      /* cover tilt */
      const box = st.getBoundingClientRect();
      const cy = box.top + box.height * (W < 768 ? 0.56 : 0.55);
      const dx = mx - (box.left + W / 2), dy = my - cy;
      const onCover = Math.abs(dx) < 0.55 * d && Math.abs(dy) < 0.55 * H && Math.abs(T - s) < 0.3 && detailRef.current === null;
      const fine = !reduced && mx > 0;
      tiltY += ((fine ? (onCover ? (dx / (0.55 * d)) * 8 : (dx / W) * 4) : 0) - tiltY) * ease(7);
      st.style.cursor = onCover ? "pointer" : "";
      tiltX += ((fine && onCover ? (-dy / (H / 2)) * 5 : 0) - tiltX) * ease(7);

      for (let v = 0; v < COUNT; v++) {
        const el = tapes.current[v];
        if (!el) continue;
        const r = mod(v - s + COUNT / 2, COUNT) - COUNT / 2;
        const B = Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) / 2;
        const u = r * (ws + gap) + (d - ws + 1.4 * gap) * B;
        if (Math.abs(u) > U * 1.95) {
          el.style.visibility = "hidden";
          continue;
        }
        const o = smooth(Math.max(0, 1 - Math.abs(r)));
        const sc = 1 / (1 + (Math.abs(u) / U) ** 1.6);
        const k = 1 / sc;
        const hovered = Math.abs(r) > 0.5 && el.matches(":hover");
        lift[v] += ((hovered ? 1 : 0) - lift[v]) * ease(12);
        const z = P * (1 - k) + o * H * 0.1;
        const x = Math.sign(u) * (XS[Math.min(XS.length - 1, Math.round(Math.abs(u) / 2))] ?? 0) * k;
        const y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012 - lift[v] * H * 0.05) * k;
        const ry = Math.sign(u) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) - 90 * o + tiltY * o;
        el.style.visibility = "visible";
        el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${tiltX * o}deg) rotateY(${ry}deg)`;
        el.style.zIndex = String(Math.round(3000 + z));
        el.style.setProperty("--sp", String(Math.min(0.6, o * 0.55 + (1 - sc) * 0.5)));
        el.style.setProperty("--cv", String((1 - o) * 0.82));
      }
      raf = requestAnimationFrame(frame);
    };

    /* 3D-rotated faces are unreliable to hit-test, so the front cover is detected by position */
    const onClick = (e: MouseEvent) => {
      if (justDragged || (e.target as HTMLElement).closest("button, .tape, [data-timeline]")) return;
      const box = st.getBoundingClientRect();
      const cy = box.top + box.height * (W < 768 ? 0.56 : 0.55);
      if (Math.abs(e.clientX - box.left - W / 2) < 0.52 * d && Math.abs(e.clientY - cy) < 0.52 * H) setDetail(mod(Math.round(s), N));
    };
    const onDown = (e: PointerEvent) => {
      justDragged = false;
      if (e.button === 0 && !(e.target as HTMLElement).closest("button, [data-timeline]")) {
        drag = { x: e.clientX, y: e.clientY, T: target, moved: false };
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        mx = e.clientX;
        my = e.clientY;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }
        if (Math.abs(dx) > 5) drag.moved = true;
      }
      if (drag.moved) target = clamp(drag.T - dx / (ws + gap), 0, N - 1);
    };
    const onUp = (e: PointerEvent) => {
      if (drag?.moved) {
        justDragged = e.type === "pointerup";
        target = clamp(Math.round(e.type === "pointercancel" ? drag.T : target), 0, N - 1);
      }
      drag = null;
    };
    const onKey = (e: KeyboardEvent) => {
      const r = section.getBoundingClientRect();
      if (detailRef.current !== null || r.top > 1 || r.bottom < window.innerHeight - 1) return;
      if (e.key === "ArrowLeft") api.current.step(-1);
      else if (e.key === "ArrowRight") api.current.step(1);
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest("button, a")) setDetail(current());
    };

    const ro = new ResizeObserver(measure);
    ro.observe(st);
    measure();
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(frame);
    });
    io.observe(section);
    st.addEventListener("pointerdown", onDown);
    st.addEventListener("click", onClick);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      st.removeEventListener("pointerdown", onDown);
      st.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <section ref={root} className="shelf-section relative h-svh bg-background" aria-label="الدورات">
      <div ref={stage} className="relative h-full w-full touch-pan-y select-none overflow-hidden">
        <div ref={probe} className="invisible absolute h-[var(--H)] w-0" />
        <div aria-hidden="true" className="halftone left-[2.4vw] top-[20vh]">تعلّم</div>
        <div aria-hidden="true" className="halftone right-[2.4vw] top-[16vh]">تطوّر</div>

        {/* Section headline & description */}
        <header className="pointer-events-none absolute inset-x-0 top-[clamp(74px,10svh,102px)] z-20 mx-auto max-w-4xl px-6 text-center">
          <h2 className="font-display text-[clamp(36px,min(5.2vw,6.8vh),68px)] leading-[1.15] text-foreground">
            اختر منهجك الدراسي
          </h2>
          <p className="mx-auto mt-3 max-w-3xl text-[clamp(15px,1.45vw,21px)] leading-relaxed text-foreground/85">
            شروحاتنا مبنية طبقاً للمناهج الدراسية الليبية والعالمية، بخطواتٍ واضحة تناسب كل مستوى. ونقدّم لك أيضاً حلولاً مفصّلة لأصعب أسئلة الامتحانات النهائية للشهادتين.
          </p>
        </header>

        <div
          className="pointer-events-none absolute left-1/2 top-[calc(var(--cy)+var(--H)*.47)] h-[calc(var(--H)*.26)] w-[min(96vw,calc(var(--H)*3.6))] -translate-x-1/2"
          style={{ background: "radial-gradient(50% 50% at 50% 40%, rgba(0,8,16,.6), rgba(0,8,16,.25) 55%, transparent 72%)" }}
        />

        <div className="absolute inset-x-0 top-[calc(var(--cy)-var(--H)/2-50px)] z-10 h-[calc(var(--H)+100px)] [perspective:1400px]">
          <div className="absolute left-1/2 top-1/2 [transform-style:preserve-3d]">
            {Array.from({ length: COUNT }, (_, v) => {
              const i = v % N;
              const c = COURSES[i];
              const ws = "calc(var(--H) * 142 / 840)";
              const d = "calc(var(--H) * 600 / 900)";
              return (
                <div key={v} ref={(el) => { tapes.current[v] = el; }} className="tape" style={{ visibility: "hidden" }} onClick={() => api.current.click(v)}>
                  <div
                    className="face flex flex-col items-center justify-between py-3"
                    style={{ width: ws, left: `calc(${ws} / -2)`, transform: `translateZ(calc(${d} / 2))`, background: c.tone, color: c.text, "--shade": "var(--sp)" } as CSSProperties}
                  >
                    <img src={COURSE_IMAGES[i]} alt="" draggable={false} loading="lazy" className="aspect-square w-[72%] rounded-full object-cover" />
                    <span className="font-display whitespace-nowrap leading-none [writing-mode:vertical-rl]" style={{ fontSize: "calc(var(--H) * .07)" }}>{c.title}</span>
                    <span className="font-display leading-none" style={{ fontSize: "calc(var(--H) * .034)" }}>فيلورا</span>
                  </div>
                  <div
                    className="face cv"
                    style={{ width: d, left: `calc(${d} / -2)`, transform: `rotateY(90deg) translateZ(calc(${ws} / 2))`, boxShadow: "0 34px 60px -30px rgba(0,0,0,.7)", "--shade": "var(--cv)" } as CSSProperties}
                  >
                    <img src={COURSE_IMAGES[i]} alt="" draggable={false} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 flex flex-col justify-between bg-[linear-gradient(180deg,rgba(0,32,50,.8),rgba(0,32,50,.05)_40%,rgba(0,32,50,.92))] p-[8%] text-center">
                      <span className="text-foreground/80" style={{ fontSize: "calc(var(--H) * .024)" }}>دورة من فيلورا</span>
                      <span className="font-display leading-[1.15]" style={{ fontSize: "calc(var(--H) * .095)" }}>{c.title}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* caption */}
        <div className="absolute left-1/2 top-[calc(var(--cy)+var(--H)/2+2.4vh)] z-20 grid w-[min(74vw,680px)] -translate-x-1/2 justify-items-center gap-1.5 text-center" aria-live="polite">
          <div ref={title} className="mask font-display w-full whitespace-nowrap text-[clamp(30px,min(4.2vw,6vh),58px)] leading-[1.2]" />
          <div ref={motto} className="mask w-full text-[clamp(13px,1.05vw,16px)] text-muted-foreground" />
          <i className="h-px w-6 bg-foreground/60" />
          <div ref={meta} className="mask w-full text-[clamp(13px,1.1vw,16px)] text-foreground/85" />
        </div>
        {[-1, 1].map((dir) => (
          <button
            key={dir}
            onClick={() => api.current.step(dir)}
            aria-label={dir < 0 ? "الدورة السابقة" : "الدورة التالية"}
            className={`liquid-glass !absolute z-20 grid h-11 w-11 cursor-pointer place-items-center rounded-full max-md:bottom-[86px] md:top-[calc(var(--cy)+var(--H)/2+2.6vh)] ${dir < 0 ? "left-4 md:left-[calc(50%-min(24vw,330px)-22px)]" : "right-4 md:right-[calc(50%-min(24vw,330px)-22px)]"}`}
          >
            <svg width="24" height="12" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.2" className={dir > 0 ? "-scale-x-100" : ""}>
              <path d="M6 1L1 6l5 5M1 6h23" />
            </svg>
          </button>
        ))}

        {/* timeline */}
        <div
          data-timeline
          className="absolute inset-x-4 bottom-5 z-20 h-10 cursor-pointer md:inset-x-9"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            api.current.go(Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (N - 1)));
          }}
        >
          <i className="absolute inset-x-0 top-3 h-px bg-foreground/60" />
          {COURSES.map((c, i) => (
            <div key={c.title} className="absolute top-3" style={{ left: `${(i / (N - 1)) * 100}%` }}>
              <i className="absolute -top-1.5 h-[13px] w-px bg-foreground/70" />
              <span className={`font-display absolute left-0 top-3 text-sm text-muted-foreground ${i === 0 ? "" : i === N - 1 ? "-translate-x-full" : "-translate-x-1/2"} ${i % 2 ? "max-md:hidden" : ""}`}>
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
          ))}
          <span ref={dot} className="absolute top-3 h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground" />
        </div>
      </div>
      {detail !== null && <CourseDetail index={detail} getRect={getRect} onClosed={() => setDetail(null)} />}
    </section>
  );
}
