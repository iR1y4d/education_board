import { useEffect, useRef, useState } from "react";
import brainSrc from "../../refrences/brain.png";
import studentSrc from "../../refrences/man-laptop.png";

// refrences/brain.png (1100 x 897)
const BRAIN_RATIO = 897 / 1100;
// refrences/man-laptop.png (965 x 559, transparent background)
const STUDENT_W = 965;
// Cranium center and brain width in man-laptop.png source pixels
const HEAD = { x: 260, y: 90, w: 164 };
const MAX_RIPPLES = 160;

type Box = { x: number; y: number; w: number; h: number; a: number };
type Ripple = { x: number; y: number; born: number; angle: number; size: number; power: number };

const FIELD_VS = `#version 300 es
layout(location=0) in vec4 a; // x, y, radius, angle
layout(location=1) in float s; // strength
uniform vec2 res;
out vec2 p; out float str;
void main(){
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float k = cos(a.w), n = sin(a.w);
  p = mat2(k, -n, n, k) * c * 1.14;
  str = s;
  vec2 px = a.xy + c * a.z * 1.14;
  gl_Position = vec4(px.x / res.x * 2. - 1., 1. - px.y / res.y * 2., 0, 1);
}`;

const FIELD_FS = `#version 300 es
precision highp float;
in vec2 p; in float str; out vec4 o;
void main(){
  float a = atan(p.y, p.x);
  float r = length(p) * (1. + .07 * sin(3. * a) + .05 * sin(5. * a + 1.7));
  float v = (1. - smoothstep(.5, 1., r)) * mix(.45, 1., smoothstep(0., .55, r));
  o = vec4(v * str, 0, 0, 1);
}`;

const SCENE_VS = `#version 300 es
void main(){
  vec2 c = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(c * 2. - 1., 0, 1);
}`;

const SCENE_FS = `#version 300 es
precision highp float;
uniform sampler2D field, brainTex, studentTex;
uniform vec2 res, view;
uniform vec4 brainRect, studentRect;
uniform float brainAlpha, studentAlpha, inside, scale, liquidPower;
out vec4 o;

vec4 photo(sampler2D t, vec4 rc, vec2 q, vec2 dx, vec2 dy){
  vec2 safeSize = max(rc.zw, vec2(1.));
  vec2 uv = (q - rc.xy) / safeSize;
  vec2 cdx = clamp(dx, vec2(-2.), vec2(2.));
  vec2 cdy = clamp(dy, vec2(-2.), vec2(2.));
  vec4 c = textureGrad(t, uv, cdx / safeSize, cdy / safeSize);
  // Clamp aa so ripples or mobile driver spikes can never fade the image alpha down
  vec2 aa = clamp(abs(dx) + abs(dy), vec2(1e-4), vec2(2.));
  vec2 e = clamp(min(q - rc.xy, rc.xy + rc.zw - q) / aa + .5, 0., 1.);
  return c * e.x * e.y;
}

void main(){
  vec3 bg = vec3(0.9333); // #EEEEEE primary background
  vec2 f = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res;
  vec2 pos = f * view;
  float v = clamp(texture(field, vec2(f.x, 1. - f.y)).r, 0., 1.);
  float t = 6.2831853 * v;
  // Liquid distortion is strictly multiplied by liquidPower (1 only in slide 2, 0 elsewhere)
  vec2 q = pos + vec2(sin(t), cos(t)) * v * 150. * scale * liquidPower;
  vec2 dx = dFdx(q), dy = dFdy(q);

  vec4 s = photo(studentTex, studentRect, q, dx, dy) * studentAlpha;
  vec4 b = photo(brainTex, brainRect, q, dx, dy) * brainAlpha;

  // Softly fade the far-right table edge if the image ends inside the viewport
  float rightEdge = view.x - (studentRect.x + studentRect.z) > 2.
    ? smoothstep(0., 40., studentRect.x + studentRect.z - q.x)
    : 1.;
  s *= rightEdge;

  // Composite transparent PNG student over #EEEEEE, then brain over student (normal)
  vec3 sBg = s.rgb + bg * (1. - s.a);
  vec3 normalRgb = b.rgb + sBg * (1. - b.a);
  // Inside the head the brain glows through the dark silhouette like an x-ray (screen blend)
  vec3 screenRgb = s.rgb + (b.rgb * .92) * (1. - s.rgb);
  vec3 xrayRgb = mix(b.rgb + bg * (1. - b.a), screenRgb + bg * (1. - max(s.a, b.a)), s.a);

  o = vec4(mix(normalRgb, xrayRgb, inside), 1.);
}`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const DISTRACTION_POINTS = [
  {
    title: "عشر تبويبات مفتوحة",
    text: "شرحٌ هنا، وملخّصٌ هناك، وفيديو ثالث يقول العكس — فيضيع وقتك قبل أن تبدأ الفهم.",
  },
  {
    title: "طرق متعارضة",
    text: "كل مصدر يعرض الفكرة بأسلوبٍ مختلف، فيتشوّش ذهنك وتكثر التساؤلات بدل أن تقلّ.",
  },
  {
    title: "مراجعة بلا خطة",
    text: "تنتهي ساعات الدراسة وأنت منهك، ولا تعرف ما الذي ثَبُت حقاً في ذهنك.",
  },
];

function createGL(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    premultipliedAlpha: true,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  if (!gl || gl.isContextLost()) return null;

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    const shaders: WebGLShader[] = [];
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s) ?? "shader compile error";
        gl.deleteShader(s);
        shaders.forEach((sh) => gl.deleteShader(sh));
        gl.deleteProgram(p);
        throw new Error(log);
      }
      gl.attachShader(p, s);
      shaders.push(s);
    }
    gl.linkProgram(p);
    shaders.forEach((sh) => gl.deleteShader(sh));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(p) ?? "link";
      gl.deleteProgram(p);
      throw new Error(log);
    }
    return p;
  };
  const field = program(FIELD_VS, FIELD_FS);
  const scene = program(SCENE_VS, SCENE_FS);
  const U = (n: string) => gl.getUniformLocation(scene, n);
  const fieldResLoc = gl.getUniformLocation(field, "res");

  const data = new Float32Array(MAX_RIPPLES * 5);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
  gl.vertexAttribDivisor(1, 1);
  const emptyVao = gl.createVertexArray();

  const texture = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // Clear any prior GL error before uploading textures
  while (gl.getError() !== gl.NO_ERROR) {}
  const textures = images.map((img) => {
    const t = texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (gl.getError() === gl.NO_ERROR) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      // Fallback for mobile drivers that glitch on NPOT mipmaps
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  });

  // Use universally supported RGBA8 for the ripple field so mobile GPUs never hit
  // R16F/HALF_FLOAT incomplete-FBO or stale GPU memory bugs across page reloads.
  const fieldTex = texture();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const fbo = gl.createFramebuffer();
  let fw = 0;
  let fh = 0;
  let fboOk = false;

  const render = (
    ripples: Ripple[],
    now: number,
    brain: Box,
    student: Box,
    inside: number,
    scale: number,
    liquidPower: number,
  ): boolean => {
    if (gl.isContextLost()) return false;
    const vw = canvas.clientWidth;
    const vh = canvas.clientHeight;
    if (!vw || !vh) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, 3000 / vw);
    const cw = Math.round(vw * dpr);
    const ch = Math.round(vh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const w = Math.max(1, Math.round(vw / 2));
    const h = Math.max(1, Math.round(vh / 2));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    if (w !== fw || h !== fh) {
      fw = w;
      fh = h;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
      fboOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    // Pass 1: ripple field (viewport-relative coords)
    let n = 0;
    if (fboOk && liquidPower > 0.001) {
      for (const r of ripples) {
        const t = (now - r.born) / 1000;
        if (t < 0) continue;
        const fade = 1 - ease(clamp((t - 2) / 0.6));
        data.set(
          [
            r.x,
            r.y,
            ((600 - 410 * Math.exp(-t / 0.9)) * r.size) / 2,
            r.angle + 0.5 * t,
            0.5 * Math.exp(-t / 0.33) * fade * r.power,
          ],
          n++ * 5,
        );
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (fboOk && n) {
      gl.useProgram(field);
      gl.uniform2f(fieldResLoc, vw, vh);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 5);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.BLEND);
    }

    // Pass 2: composite scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.useProgram(scene);
    gl.bindVertexArray(emptyVao);
    [fieldTex, ...textures].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform1i(U("field"), 0);
    gl.uniform1i(U("brainTex"), 1);
    gl.uniform1i(U("studentTex"), 2);
    gl.uniform2f(U("res"), cw, ch);
    gl.uniform2f(U("view"), vw, vh);
    gl.uniform4f(U("brainRect"), brain.x, brain.y, brain.w, brain.h);
    gl.uniform4f(U("studentRect"), student.x, student.y, student.w, student.h);
    gl.uniform1f(U("brainAlpha"), brain.a);
    gl.uniform1f(U("studentAlpha"), student.a);
    gl.uniform1f(U("inside"), inside);
    gl.uniform1f(U("scale"), scale);
    gl.uniform1f(U("liquidPower"), fboOk ? liquidPower : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };

  const dispose = () => {
    if (gl.isContextLost()) return;
    [fieldTex, ...textures].forEach((t) => gl.deleteTexture(t));
    gl.deleteFramebuffer(fbo);
    gl.deleteBuffer(buf);
    gl.deleteVertexArray(vao);
    gl.deleteVertexArray(emptyVao);
    gl.deleteProgram(field);
    gl.deleteProgram(scene);
  };

  return { render, dispose, isLost: () => gl.isContextLost() };
}

export default function LiquidImages() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const slide1 = useRef<HTMLDivElement>(null);
  const slide2 = useRef<HTMLDivElement>(null);
  const slide3 = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const brain = useRef<HTMLImageElement>(null);
  const student = useRef<HTMLImageElement>(null);
  const [glReady, setGlReady] = useState(false);

  useEffect(() => {
    const section = root.current!;
    const st = stage.current!;
    const s1El = slide1.current!;
    const s2El = slide2.current!;
    const s3El = slide3.current!;
    const cv = canvas.current!;
    const brainEl = brain.current!;
    const studentEl = student.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    let glCtx: ReturnType<typeof createGL> = null;
    let ripples: Ripple[] = [];
    let raf = 0;
    let last = 0;
    let progress = -1; // 0 = slide 1, 1 = slide 2 (liquid), 2 = slide 3 (head)
    let angle = 0;
    let scale = 1;
    let inView = false;
    let sweptSlide2 = false;
    let hasPainted = false;
    let dead = false;

    const schedule = () => {
      if (!raf && !dead && inView) raf = requestAnimationFrame(render);
    };

    const addRipple = (x: number, y: number, size = scale, power = 1, born = performance.now()) => {
      if (reduced.matches || !glCtx) return;
      angle += 2.4;
      ripples.push({ x, y, born, angle, size, power });
      if (ripples.length > MAX_RIPPLES) ripples.shift();
      schedule();
    };

    const targetProgress = () => {
      const top1 = s1El.getBoundingClientRect().top;
      const top2 = s2El.getBoundingClientRect().top;
      const top3 = s3El.getBoundingClientRect().top;
      const d12 = Math.max(1, top2 - top1);
      const d23 = Math.max(1, top3 - top2);
      return top2 > 0 ? clamp(-top1 / d12, 0, 1) : 1 + clamp(-top2 / d23, 0, 1);
    };

    // Strict gate: liquid distortion is active ONLY while on slide 2 (progress ≈ 1)
    const getLiquidPower = (p: number) => ease(1 - clamp(Math.abs(p - 1) / 0.48));

    const layout = () => {
      const vw = st.clientWidth;
      const vh = st.clientHeight;
      const portrait = window.matchMedia("(max-aspect-ratio: 1/1)").matches;
      const sr = studentEl.getBoundingClientRect();

      // Match the fixed-width centered container (max-w-7xl = 1280px) so text & brain stay close on wide screens
      const cw = Math.min(vw, 1280);
      const cLeft = (vw - cw) / 2;

      const bw = portrait ? Math.min(vw * 0.84, vh * 0.38) : Math.min(cw * 0.4, vh * 0.62);
      // RTL flow: Slide 1 text is on the right -> brain on the left of container
      const A = {
        cx: portrait ? vw * 0.5 : cLeft + cw * 0.24,
        cy: vh * (portrait ? 0.27 : 0.44),
        w: bw,
      };
      // Slide 2 text is on the left -> brain glides to the right of container
      const B = {
        cx: portrait ? vw * 0.5 : cLeft + cw * 0.76,
        cy: vh * (portrait ? 0.24 : 0.44),
        w: bw,
      };
      // Slide 3: brain travels cleanly into the young man's head
      const k = sr.width / STUDENT_W;
      const C = { cx: sr.left + HEAD.x * k, cy: sr.top + HEAD.y * k, w: HEAD.w * k };

      const second = progress > 1;
      const t = ease(clamp(second ? progress - 1 : progress));
      const from = second ? B : A;
      const to = second ? C : B;
      const arc = Math.sin(Math.PI * t);
      const w = mix(from.w, to.w, t) * (second ? 1 : 1 - 0.14 * arc);
      const h = w * BRAIN_RATIO;
      const cx = mix(from.cx, to.cx, t);
      const cy = mix(from.cy, to.cy, t) - arc * vh * (second ? 0.06 : 0.04);

      scale = clamp((bw * BRAIN_RATIO) / 500, 0.45, 1.6);
      return {
        brain: { x: cx - w / 2, y: cy - h / 2, w, h, a: 1 },
        student: { x: sr.left, y: sr.top, w: sr.width, h: sr.height, a: sr.top < vh ? 1 : 0 },
        inside: second ? ease(clamp((progress - 1.65) / 0.35)) : 0,
        liquidPower: getLiquidPower(progress),
      };
    };

    const triggerSlide2Sweep = (b: Box) => {
      if (reduced.matches || !glCtx) return;
      const now = performance.now();
      for (let i = 0; i <= 50; i++) {
        const p = i / 50;
        addRipple(
          b.x - b.w * 0.05 + b.w * 1.1 * p,
          b.y + b.h * (0.5 + 0.22 * Math.sin(6.8 * p)),
          scale * 0.85,
          0.55,
          now + p * 950,
        );
      }
    };

    const render = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - (last || now)) / 1000) || 0.016;
      last = now;
      const target = targetProgress();
      if (progress < 0 || reduced.matches) progress = target;
      else progress += (target - progress) * (1 - Math.exp(-dt / 0.11));
      const moving = Math.abs(target - progress) > 0.0008;
      if (!moving) progress = target;

      const s = layout();
      brainEl.style.width = `${s.brain.w}px`;
      brainEl.style.transform = `translate3d(${s.brain.x}px, ${s.brain.y}px, 0)`;

      // Trigger one wave when arriving on slide 2 (where the brain represents distraction)
      const onSlide2 = Math.abs(progress - 1) < 0.28;
      if (onSlide2 && !sweptSlide2 && glCtx) {
        sweptSlide2 = true;
        triggerSlide2Sweep(s.brain);
      } else if (Math.abs(progress - 1) > 0.55) {
        sweptSlide2 = false;
        ripples = [];
      }

      ripples = ripples.filter((r) => now - r.born < 2600);
      if (glCtx) {
        const painted = glCtx.render(ripples, now, s.brain, s.student, s.inside, scale, s.liquidPower);
        if (painted && !hasPainted) {
          hasPainted = true;
          setGlReady(true);
        }
      }

      if ((ripples.length && s.liquidPower > 0.001) || moving) schedule();
      else last = 0;
    };

    const initGL = () => {
      if (dead || glCtx) return;
      if (!brainEl.complete || !brainEl.naturalWidth || !studentEl.complete || !studentEl.naturalWidth) return;
      try {
        glCtx = createGL(cv, [brainEl, studentEl]);
      } catch (err) {
        console.warn(err);
      }
      if (!glCtx) return;
      // Show the canvas element first so clientWidth/clientHeight are non-zero when rendering,
      // but keep fallback images visible until the first valid WebGL frame actually paints.
      cv.style.display = "block";
      schedule();
    };

    const waitImage = (img: HTMLImageElement) =>
      new Promise<void>((resolve, reject) => {
        const ready = () =>
          img.naturalWidth > 0 ? resolve() : reject(new Error("image failed"));
        if (img.complete) {
          ready();
          return;
        }
        img.addEventListener("load", ready, { once: true });
        img.addEventListener("error", () => reject(new Error("image failed")), { once: true });
      });

    // Pointer and touch ripples — strictly limited to slide 2
    let px = -99;
    let py = -99;
    let pt = 0;
    const drop = (x: number, y: number) => {
      if (!inView || Math.abs(progress - 1) > 0.45) return;
      const now = performance.now();
      if (Math.hypot(x - px, y - py) <= 1 || now - pt < 15) return;
      px = x;
      py = y;
      pt = now;
      addRipple(x, y);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "touch") drop(e.clientX, e.clientY);
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) drop(t.clientX, t.clientY);
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      glCtx = null;
      ripples = [];
      hasPainted = false;
      cv.style.display = "none";
      setGlReady(false);
    };
    const onRestored = () => {
      if (dead) return;
      initGL();
    };
    const onVisible = () => {
      if (dead || document.visibilityState === "hidden") return;
      if (glCtx?.isLost()) {
        glCtx = null;
        hasPainted = false;
        cv.style.display = "none";
        setGlReady(false);
        initGL();
        return;
      }
      schedule();
    };
    const onPageShow = () => {
      if (dead) return;
      onVisible();
    };

    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView) schedule();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    });
    io.observe(section);

    const ro = new ResizeObserver(schedule);
    ro.observe(st);
    ro.observe(studentEl);

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    cv.addEventListener("webglcontextlost", onLost);
    cv.addEventListener("webglcontextrestored", onRestored);

    Promise.all([waitImage(brainEl), waitImage(studentEl)])
      .then(() =>
        Promise.all([
          brainEl.decode?.().catch(() => {}) ?? Promise.resolve(),
          studentEl.decode?.().catch(() => {}) ?? Promise.resolve(),
        ]),
      )
      .then(() => {
        if (dead) return;
        initGL();
      })
      .catch(() => {});

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
      cv.removeEventListener("webglcontextlost", onLost);
      cv.removeEventListener("webglcontextrestored", onRestored);
      glCtx?.dispose();
      glCtx = null;
    };
  }, []);

  return (
    <section
      ref={root}
      id="learn"
      className="brain-journey relative z-20 -mb-[100svh] bg-[#EEEEEE] text-[#011627]"
      aria-label="رحلة التعلّم والتركيز"
    >
      {/* Sticky viewport layer holding the WebGL canvas and fallback brain */}
      <div
        ref={stage}
        className="pointer-events-none sticky top-0 z-[1] h-svh w-full overflow-hidden bg-[#EEEEEE]"
      >
        <img
          ref={brain}
          src={brainSrc}
          alt="دماغ بشري"
          draggable={false}
          className={`absolute left-0 top-0 z-[2] h-auto max-w-none origin-top-left select-none ${glReady ? "opacity-0" : "opacity-100"}`}
          style={{ width: 0 }}
        />
        <canvas
          ref={canvas}
          aria-hidden="true"
          style={{ display: "none" }}
          className="absolute inset-0 z-[1] h-full w-full"
        />
      </div>

      {/* Three scroll slides overlaid on the sticky stage */}
      <div className="relative z-10 -mt-[100svh]">
        {/* Slide 1: Everything in one place (calm brain, NO liquid effect) */}
        <div ref={slide1} className="relative h-[78svh] min-h-[460px]">
          <div className="brain-container">
            <div className="brain-copy brain-copy-right">
              <h2 className="font-display text-[clamp(2.2rem,min(4.8vw,8svh),4.5rem)] leading-[1.2] text-[#011627]">
                كـــل مـــا تحتاجـــه للدراســـة <span className="text-[#313C6E]">في مكـــان واحـــد</span>
              </h2>
              <p className="mt-5 max-w-lg text-[clamp(0.95rem,min(1.25vw,2.2svh),1.15rem)] leading-relaxed text-[#011627]/75">
                لا تنقّل بين المواقع، ولا تحتار بين طرق الشرح المختلفة. عندك مساعد ذكي يوصّلك للمعلومة، يبسّطها لك، ويخليك تتدرّب عليها في نفس المكان.
              </p>
            </div>
          </div>
        </div>

        {/* Slide 2: Brain distraction from multiple sources (LIQUID EFFECT ONLY HERE) */}
        <div ref={slide2} className="relative h-[78svh] min-h-[460px]">
          <div className="brain-container">
            <div className="brain-copy brain-copy-left">
              <h2 className="font-display text-[clamp(2.1rem,min(4.4vw,7.5svh),4.2rem)] leading-[1.2] text-[#011627]">
                <span className="text-[#313C6E]">تشـــويش الدمـــاغ</span> من تعـــدد المصـــادر
              </h2>
              <ol className="mt-[min(3svh,1.75rem)] border-t border-[#011627]/15">
                {DISTRACTION_POINTS.map((item) => (
                  <li key={item.title} className="border-b border-[#011627]/15 py-[min(1.4svh,0.85rem)]">
                    <h3 className="font-display text-xl text-[#010736] sm:text-2xl">{item.title}</h3>
                    <p className="mt-1 text-[clamp(0.85rem,min(1.1vw,1.9svh),1rem)] leading-relaxed text-[#011627]/75">
                      {item.text}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Slide 3: Clarity — brain lands in the student's head; stays pinned while CourseShelf rises over it */}
        <div ref={slide3} className="relative h-[200svh]">
          <div className="brain-slide-you sticky top-0 h-svh min-h-[500px] overflow-hidden">
            <div className="brain-container">
              <img
                ref={student}
                src={studentSrc}
                alt="طالب يدرس على الحاسوب المحمول"
                draggable={false}
                className={`brain-student pointer-events-none select-none ${glReady ? "opacity-0" : "opacity-100"}`}
              />
              <div className="brain-copy brain-copy-you">
                <h2 className="font-display text-[clamp(2.2rem,min(4.6vw,7.8svh),4.35rem)] leading-[1.2] text-[#011627]">
                  والآن... <span className="text-[#313C6E]">المعلـــومـــة في رأسك.</span>
                </h2>
                <p className="mt-5 max-w-md text-[clamp(0.95rem,min(1.25vw,2.2svh),1.15rem)] leading-relaxed text-[#011627]/75">
                  مسارٌ واحد واضح يعيد ترتيب أفكارك. افتح درسك التالي وادخل امتحانك وأنت واثق أن كل فكرة مستقرّة في ذهنك.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
