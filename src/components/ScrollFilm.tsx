import { useEffect, useRef } from "react";
import { PLAN_IMAGES, SCROLL_POSTER, SCROLL_VIDEO } from "@/media";
import { decodeFilm, type Film } from "@/utils/film";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lin = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeIn = (x: number) => x ** 3;
const easeIO = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/* [reel time, film time] for the 6.16 s film; scaled to the length of whatever video is used */
const KEYS = [[0, 0], [4.3, 3.62], [6, 3.95], [7, 4.3], [7.6, 4.45], [8.6, 5.96], [9.8, 6.12]];
function filmFraction(T: number) {
  let i = 1;
  while (i < KEYS.length - 1 && T > KEYS[i][0]) i++;
  const [a, fa] = KEYS[i - 1];
  const [b, fb] = KEYS[i];
  return mix(fa, fb, lin(T, a, b)) / 6.16;
}

const PLANS = [
  { title: "Ask", sub: "Instant answers", text: "Explanations that meet you where you are, any hour.", cta: "Start asking", solid: true },
  { title: "Practise", sub: "Guided exercises", text: "Questions that adapt to what you find hard.", cta: "Try a set", solid: false },
  { title: "Master", sub: "Your study plan", text: "A path built around your goals, exams and pace.", cta: "Begin Journey", solid: true },
];

const solidPill = "pill bg-foreground text-primary-foreground";

function show(el: HTMLElement, opacity: number, transform: string, blur = 0) {
  el.style.opacity = String(opacity);
  el.style.visibility = opacity < 0.01 ? "hidden" : "visible";
  el.style.filter = blur > 0.05 ? `blur(${blur}px)` : "none";
  el.style.transform = transform;
}

export default function ScrollFilm() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const poster = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const section = root.current!;
    const st = stage.current!;
    const ctx = canvas.current!.getContext("2d")!;
    const vid = video.current!;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => st.querySelector<T>(s)!;
    const signA = $("#signA"), signB = $("#signB"), wall = $("#wall"), zone = $("#zone"), plans = $("#plans");
    const cards = Array.from(plans.children) as HTMLElement[];
    const s1 = $("#s1"), s2 = $("#s2");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const abort = new AbortController();
    const bitmaps = new Map<number, ImageBitmap>();
    const loading = new Set<number>();
    let film: Film | null = null;
    let fallback = false;
    let started = false;
    let raf = 0, last = 0, p = -1, lastFrame = 0, drawn = "";

    const load = () => {
      if (started) return;
      started = true;
      decodeFilm(SCROLL_VIDEO, abort.signal, (f) => (film = f)).catch(() => {
        if (abort.signal.aborted) return;
        film = null;
        fallback = true;
        vid.src = SCROLL_VIDEO;
        vid.onloadeddata = () => {
          vid.style.opacity = "1";
        };
      });
    };

    const request = (i: number) => {
      const blob = film?.frames[i];
      if (!blob || bitmaps.has(i) || loading.has(i)) return;
      loading.add(i);
      createImageBitmap(blob).then((bmp) => {
        loading.delete(i);
        if (abort.signal.aborted) return bmp.close();
        bitmaps.set(i, bmp);
        while (bitmaps.size > 36) {
          let far = i;
          for (const k of bitmaps.keys()) if (Math.abs(k - lastFrame) > Math.abs(far - lastFrame)) far = k;
          bitmaps.get(far)!.close();
          bitmaps.delete(far);
        }
      });
    };

    const drawFilm = (T: number) => {
      const frac = filmFraction(T);
      if (fallback) {
        const t = frac * (vid.duration || 0);
        if (!vid.seeking && Math.abs(vid.currentTime - t) > 0.03) vid.currentTime = t;
        return;
      }
      if (!film) return;
      const x = clamp(frac * film.duration * film.fps, 0, film.count - 1);
      const i0 = Math.floor(x);
      const dir = i0 >= lastFrame ? 1 : -1;
      lastFrame = i0;
      for (let k = -2; k <= 6; k++) request(i0 + k * dir);
      const b0 = bitmaps.get(i0);
      if (!b0) return;
      const b1 = bitmaps.get(i0 + 1);
      const alpha = b1 ? x - i0 : 0;
      const key = `${i0}:${alpha.toFixed(2)}`;
      if (key === drawn) return;
      drawn = key;
      const c = canvas.current!;
      if (c.width !== b0.width || c.height !== b0.height) {
        c.width = b0.width;
        c.height = b0.height;
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(b0, 0, 0);
      if (b1 && alpha > 0) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(b1, 0, 0);
      }
      c.style.opacity = "1";
      poster.current!.style.opacity = "0";
    };

    const beats = (T: number) => {
      const W = st.clientWidth, H = st.clientHeight;
      const S = Math.max(W / 1600, H / 900);
      scene.current!.style.transform = `translate(${-800 * S}px, ${-450 * S}px) scale(${S})`;
      const VW = W / S, VX0 = 800 - VW / 2;
      const narrow = VW < 760, tight = VW < 560;
      const fx = (x: number, w: number, pad = 24) => Math.min(Math.max(x, VX0 + pad), VX0 + VW - w - pad);

      /* flying titles */
      const turn = easeIO(lin(T, 2.8, 4.3));
      const sign = (el: HTMLElement, q: number, offY: number, base: number, fade: number) => {
        const s = 1 / Math.max(0.06, 1 - q);
        const x = 800 + turn * 900;
        const y = 455 + offY * s;
        const fit = Math.min(1, VW / 800);
        const blur = Math.max(0, s - 2.6) * 1.6;
        el.style.fontSize = `${base}px`;
        show(el, clamp(fade) * (1 - lin(s, 5.5, 9)), `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s * fit})`, blur / s);
      };
      sign(signA, easeIn(lin(T, 0, 1.65)) * 0.93, -80, 64, 1);
      sign(signB, mix(-1.4, 0.93, easeIn(lin(T, 1.5, 3.4))), -70, 58, lin(T, 1.5, 1.9));

      const wIn = easeOut(lin(T, 3.3, 4.2)), wOut = easeIn(lin(T, 6, 6.6));
      show(wall, wIn * (1 - wOut) * 0.95,
        `translate(${fx(1000, wall.offsetWidth) - wOut * 420 + (1 - wIn) * 260}px,175px) perspective(900px) rotateY(-10deg)`,
        (1 - wIn) * 6 + wOut * 8);

      const zIn = easeOut(lin(T, 3.95, 4.3)), zOut = lin(T, 5.95, 6.3);
      show(zone, zIn * (1 - zOut),
        `translate(${fx(170, 330) - zOut * 160}px,${narrow ? 420 : 330}px) perspective(1000px) rotateY(12deg) scale(${0.94 + 0.06 * zIn})`,
        (1 - zIn) * 10 + zOut * 12);
      zone.style.pointerEvents = zIn * (1 - zOut) > 0.5 ? "auto" : "none";

      const pOut = easeIn(lin(T, 7.35, 7.95));
      const pw = tight ? 440 : 692;
      const pfit = Math.min(1, (VW - (tight ? 100 : 40)) / pw);
      plans.classList.toggle("plans-tight", tight);
      plans.classList.toggle("plans-live", T > 6.4 && T < 7.6);
      plans.style.transform = `translate(${fx(250, pw * pfit, 20) - pOut * 40}px,${250 + pOut * 60 + (1 - pfit) * 120}px) scale(${pfit * (1 - pOut * 0.45)})`;
      plans.style.pointerEvents = T > 6.4 && T < 7.4 ? "auto" : "none";
      [6.15, 6.35, 6.75].forEach((t0, i) => {
        const k = easeOut(lin(T, t0, t0 + 0.3));
        show(cards[i], k * (1 - lin(T, 7.6, 7.95)),
          `perspective(1200px) rotateY(-10deg) translateY(${(1 - k) * 30}px) scale(${[0.82, 0.91, 1][i]})`,
          (1 - k) * 12);
      });

      /* closing slides over the final shot */
      const oIn = easeOut(lin(T, 7.7, 8.1));
      const sm = lin(T, 8.85, 9.3);
      show(s1, oIn * (1 - sm), `translateY(-50%) scale(${1.25 - 0.25 * oIn})`, (1 - oIn) * 14 + sm * 10);
      show(s2, oIn * sm, "translateY(-50%)", (1 - sm) * 10);
      s1.style.pointerEvents = oIn * (1 - sm) > 0.5 ? "auto" : "none";
      s2.style.pointerEvents = oIn * sm > 0.5 ? "auto" : "none";
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const r = section.getBoundingClientRect();
      const target = clamp(-r.top / Math.max(1, r.height - st.clientHeight));
      p = p < 0 || reduced ? target : p + (target - p) * (1 - Math.exp(-dt * 7));
      beats(p * 9.8);
      drawFilm(p * 9.8);
      raf = requestAnimationFrame(frame);
    };

    /* start downloading a bit before the section arrives; animate only while visible */
    const preload = new IntersectionObserver(([e]) => e.isIntersecting && load(), { rootMargin: "100% 0px" });
    const visible = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(frame);
      else p = -1;
    });
    preload.observe(section);
    visible.observe(section);

    return () => {
      abort.abort();
      cancelAnimationFrame(raf);
      preload.disconnect();
      visible.disconnect();
      bitmaps.forEach((b) => b.close());
      vid.removeAttribute("src");
    };
  }, []);

  return (
    <section ref={root} className="relative h-[800vh] bg-background" aria-label="Your study journey">
      <div ref={stage} className="film-stage sticky top-0 h-svh w-full overflow-hidden">
        <img ref={poster} src={SCROLL_POSTER} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500" />
        <video ref={video} muted playsInline preload="auto" className="absolute inset-0 h-full w-full object-cover opacity-0" />
        <canvas ref={canvas} width={1280} height={720} className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500" />
        {/* navy grade that ties the film to the hero and blends the section edges */}
        <div className="pointer-events-none absolute inset-0 bg-background/30" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background))_0,transparent_18%,transparent_76%,hsl(var(--background))_100%)]" />

        <div ref={scene} className="pointer-events-none absolute left-1/2 top-1/2 h-[900px] w-[1600px] origin-top-left">
          <h2 id="signA" className="film-el sign font-display">
            Velorah<small>Study companion</small>
          </h2>
          <h2 id="signB" className="film-el sign font-display">
            Ask <span className="text-muted-foreground">anything.</span>
          </h2>
          <h2 id="wall" className="film-el font-display text-[104px] leading-[.95] tracking-[-2px]">
            Every
            <br />
            <span className="text-foreground/60">question.</span>
          </h2>

          <div id="zone" className="film-el zone liquid-glass glass-card !absolute w-[330px] origin-left p-7">
            <h3 className="font-display text-[46px] leading-none">
              Focus <span className="text-muted-foreground">room</span>
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">A quiet space where your assistant explains each step until it clicks.</p>
            <div className="more">
              <div className="overflow-hidden">
                <p className="pt-3 text-xs uppercase tracking-[.16em] text-muted-foreground">Start a session</p>
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button className={`${solidPill} h-10 px-5 text-sm`}>Explore</button>
              <button className="second pill liquid-glass h-10 px-5 text-sm">Meet your tutor</button>
            </div>
          </div>

          <div id="plans" className="absolute left-0 top-0 flex origin-top-left items-end">
            {PLANS.map((plan, i) => (
              <div key={plan.title} className="plan-wrap">
                <div className="plan liquid-glass glass-card p-3.5 pb-4">
                  <img src={PLAN_IMAGES[i]} alt="" loading="lazy" className="h-[150px] w-full rounded-2xl object-cover" />
                  <h4 className="font-display mt-3 text-4xl">{plan.title}</h4>
                  <p className="mt-1 text-[11px] uppercase tracking-[.14em] text-muted-foreground">{plan.sub}</p>
                  <p className="mt-2 min-h-9 text-[12.5px] leading-snug text-foreground/75">{plan.text}</p>
                  <button className={`${plan.solid ? solidPill : "pill liquid-glass"} mt-3 h-9 w-full text-[13px]`}>{plan.cta}</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-0 text-center">
          <div id="s1" className="invisible absolute inset-x-5 top-1/2 opacity-0">
            <h2 className="font-display text-[clamp(52px,8vw,128px)] leading-[.95] tracking-[-2px] [text-shadow:0_4px_30px_rgba(0,0,0,.45)]">
              Learn beyond
              <br />
              <span className="text-foreground/65">yesterday.</span>
            </h2>
            <button className="pill liquid-glass mt-10 px-12 py-4">Begin Journey</button>
          </div>
          <div id="s2" className="invisible absolute inset-x-5 top-1/2 opacity-0 [text-shadow:0_4px_30px_rgba(0,0,0,.45)]">
            <p className="text-lg text-foreground/80 sm:text-2xl">
              See how your assistant thinks
              <br />
              before your very first lesson.
            </p>
            <h2 className="font-display mt-5 text-[clamp(44px,6vw,92px)] leading-none">Take a free tour</h2>
            <button className="pill liquid-glass mt-10 px-12 py-4">Begin Journey</button>
          </div>
        </div>
      </div>
    </section>
  );
}
