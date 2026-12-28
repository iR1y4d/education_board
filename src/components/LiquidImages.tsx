import { useEffect, useRef, useState, type CSSProperties } from "react";
import { LIQUID_GREYSCALE, LIQUID_IMAGES } from "@/media";

/* Pass 1: soft discs accumulate into a half-resolution "ripple field" */
const RIPPLE_VS = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec4 ripple; // x, y, diameter, strength
layout(location=2) in float angle;
uniform vec2 size;
out vec2 uv; out float amp; out float rot;
void main(){
  uv = corner; amp = ripple.w; rot = angle;
  vec2 p = ripple.xy + corner * ripple.z * .5 * 1.12;
  uv *= 1.12;
  gl_Position = vec4(p.x/size.x*2.-1., 1.-p.y/size.y*2., 0, 1);
}`;
const RIPPLE_FS = `#version 300 es
precision highp float;
in vec2 uv; in float amp; in float rot; out vec4 o;
void main(){
  float a = atan(uv.y, uv.x) + rot;
  float r = length(uv) * (1. + .07*sin(3.*a) + .05*sin(5.*a+1.7));
  float v = (1. - smoothstep(.5, 1., r)) * mix(.45, 1., smoothstep(0., .55, r));
  o = vec4(v * amp, 0, 0, 1);
}`;

/* Pass 2: displace the images through the field */
const SCENE_VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0, 1); }`;
const SCENE_FS = `#version 300 es
precision highp float;
uniform sampler2D field, t0, t1, t2;
uniform vec4 rects[3];
uniform vec2 res;
uniform float dpr, scale, grey;
out vec4 o;
vec3 photo(sampler2D tex, vec4 r, vec2 q, vec3 col){
  vec2 d = min(q - r.xy, r.xy + r.zw - q);
  vec2 fw = max(fwidth(q), vec2(1e-4));
  vec2 e = d / fw + .5;
  float alpha = clamp(min(e.x, e.y), 0., 1.);
  vec2 ts = vec2(textureSize(tex, 0));
  float fit = max(r.z/ts.x, r.w/ts.y);
  vec2 shown = ts * fit;
  vec2 uv = (q - r.xy - (r.zw - shown)*.5) / shown;
  vec3 c = textureGrad(tex, uv, dFdx(q)/shown, dFdy(q)/shown).rgb;
  c = mix(c, vec3(dot(c, vec3(.2126,.7152,.0722))), grey);
  return mix(col, c, alpha);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / dpr;
  float v = texture(field, gl_FragCoord.xy / res).r;
  vec2 q = p + vec2(sin(6.2831853*v), cos(6.2831853*v)) * v * 150. * scale;
  vec3 col = vec3(0., .1686, .26); // the site navy
  col = photo(t0, rects[0], q, col);
  col = photo(t1, rects[1], q, col);
  col = photo(t2, rects[2], q, col);
  o = vec4(col, 1);
}`;

type Ripple = { x: number; y: number; born: number; phase: number };

export default function LiquidImages() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const section = root.current!;
    const cv = canvas.current!;
    const gl = cv.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return;

    const program = (vs: string, fs: string) => {
      const prog = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const sh = gl.createShader(type)!;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        gl.attachShader(prog, sh);
      }
      gl.linkProgram(prog);
      return prog;
    };
    const ripple = program(RIPPLE_VS, RIPPLE_FS);
    const scene = program(SCENE_VS, SCENE_FS);
    if (!gl.getProgramParameter(ripple, gl.LINK_STATUS) || !gl.getProgramParameter(scene, gl.LINK_STATUS)) return;

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
    gl.vertexAttribDivisor(2, 1);
    const empty = gl.createVertexArray()!;

    const fieldTex = gl.createTexture()!;
    const fbo = gl.createFramebuffer()!;
    const textures: WebGLTexture[] = [];
    const ripples: Ripple[] = [];
    const data = new Float32Array(160 * 5);
    let W = 0, H = 0, fw = 0, fh = 0, dpr = 1, scale = 1;
    let rects: number[] = [];
    let raf = 0, sweepRaf = 0, ready = false, disposed = false, inView = false, swept = false;
    let lastDrop = 0, lx = -99, ly = -99, phase = 0;

    const imgs = () => Array.from(section.querySelectorAll("img"));

    const draw = () => {
      raf = 0;
      if (!ready) return;
      const now = performance.now();
      let n = 0;
      for (let i = ripples.length - 1; i >= 0; i--) if ((now - ripples[i].born) / 1000 >= 2.6) ripples.splice(i, 1);
      for (const r of ripples) {
        const t = (now - r.born) / 1000;
        const fade = 1 - Math.min(1, Math.max(0, (t - 2) / 0.6));
        data.set([r.x, r.y, (600 - 410 * Math.exp(-t / 0.9)) * scale, 0.5 * Math.exp(-t / 0.33) * fade * fade * (3 - 2 * fade), r.phase + 0.5 * t], n++ * 5);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, fw, fh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (n) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(ripple);
        gl.uniform2f(gl.getUniformLocation(ripple, "size"), W, H);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 5), gl.DYNAMIC_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(scene);
      const u = (name: string) => gl.getUniformLocation(scene, name);
      [fieldTex, ...textures].forEach((tex, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(u(["field", "t0", "t1", "t2"][i]), i);
      });
      gl.uniform4fv(u("rects"), rects);
      gl.uniform2f(u("res"), cv.width, cv.height);
      gl.uniform1f(u("dpr"), dpr);
      gl.uniform1f(u("scale"), scale);
      gl.uniform1f(u("grey"), LIQUID_GREYSCALE ? 1 : 0);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (ripples.length) schedule();
    };
    const schedule = () => {
      if (!raf && !disposed) raf = requestAnimationFrame(draw);
    };

    const resize = () => {
      W = section.clientWidth;
      H = section.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2, 3000 / W);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      fw = Math.ceil(W / 2);
      fh = Math.ceil(H / 2);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fieldTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, fw, fh, 0, gl.RED, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
      const s = section.getBoundingClientRect();
      rects = imgs().flatMap((im) => {
        const r = im.getBoundingClientRect();
        return [r.left - s.left, r.top - s.top, r.width, r.height];
      });
      scale = Math.min(1.8, Math.max(0.45, rects[3] / 500));
      schedule();
    };

    const drop = (x: number, y: number) => {
      const now = performance.now();
      if (!ready || now - lastDrop < 15 || Math.hypot(x - lx, y - ly) <= 1) return;
      lastDrop = now;
      lx = x;
      ly = y;
      if (ripples.length >= 160) ripples.shift();
      ripples.push({ x, y, born: now, phase: (phase += 2.4) });
      schedule();
    };
    const at = (cx: number, cy: number) => {
      if (!inView) return;
      const s = section.getBoundingClientRect();
      if (cy >= s.top && cy <= s.bottom) drop(cx - s.left, cy - s.top);
    };

    /* a smooth path through the three image centres, with a gentle wave when they sit in a row */
    const path = (k: number): [number, number] => {
      const c = [0, 1, 2].map((i) => [rects[i * 4] + rects[i * 4 + 2] / 2, rects[i * 4 + 1] + rects[i * 4 + 3] / 2]);
      const row = Math.abs(c[0][1] - c[1][1]) < 10;
      const t = -0.08 + k * 1.16;
      const [x, y] = [0, 1].map((a) => c[0][a] * 2 * (t - 0.5) * (t - 1) + c[1][a] * -4 * t * (t - 1) + c[2][a] * 2 * t * (t - 0.5));
      return [x, y + (row ? Math.sin(6.8 * k) * 0.22 * rects[3] : 0)];
    };
    const sweep = () => {
      const start = performance.now();
      const step = () => {
        const k = (performance.now() - start) / 1300;
        if (k > 1 || disposed) return;
        drop(...path(k));
        sweepRaf = requestAnimationFrame(step);
      };
      step();
    };

    const onPointer = (e: PointerEvent) => e.pointerType !== "touch" && at(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => at(e.touches[0].clientX, e.touches[0].clientY);
    const onScroll = () => {
      if (!inView || !ready) return;
      const s = section.getBoundingClientRect();
      const k = ((window.innerHeight - s.top) / (window.innerHeight + s.height) - 0.2) / 0.6;
      if (k > 0 && k < 1) drop(...path(k));
    };

    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (e.intersectionRatio > 0.6 && ready && !swept) {
          swept = true;
          sweep();
        }
        if (!inView) swept = false;
      },
      { threshold: [0, 0.65] }
    );
    const ro = new ResizeObserver(() => ready && resize());

    Promise.all(
      LIQUID_IMAGES.map(
        (src) =>
          new Promise<HTMLImageElement>((res, rej) => {
            const im = new Image();
            im.crossOrigin = "anonymous";
            im.onload = () => res(im);
            im.onerror = rej;
            im.src = src;
          })
      )
    )
      .then((list) => {
        if (disposed) return;
        list.forEach((im) => {
          const tex = gl.createTexture()!;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          textures.push(tex);
        });
        ready = true;
        resize();
        setLive(true);
        ro.observe(section);
        io.observe(section);
      })
      .catch(() => {
        /* images that cannot be read stay as plain pictures */
      });

    const onLost = (e: Event) => {
      e.preventDefault();
      ready = false;
      setLive(false);
    };
    cv.addEventListener("webglcontextlost", onLost);
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(sweepRaf);
      io.disconnect();
      ro.disconnect();
      cv.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("scroll", onScroll);
      textures.forEach((t) => gl.deleteTexture(t));
    };
  }, []);

  return (
    <section ref={root} className="liquid relative h-svh min-h-[520px] w-full overflow-hidden bg-background" aria-label="Gallery">
      {LIQUID_IMAGES.map((src, i) => (
        <img
          key={i}
          src={src}
          alt=""
          loading="lazy"
          className={`liquid-img liquid-img-${i}`}
          style={{ filter: LIQUID_GREYSCALE ? "grayscale(1)" : undefined } as CSSProperties}
        />
      ))}
      <canvas ref={canvas} className={`pointer-events-none absolute inset-0 h-full w-full ${live ? "opacity-100" : "opacity-0"}`} />
    </section>
  );
}
