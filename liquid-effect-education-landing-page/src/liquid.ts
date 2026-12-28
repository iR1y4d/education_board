// Liquid ripple effect (two WebGL 2 passes) + the brain's scroll journey.

type Box = { x: number; y: number; w: number; h: number; a: number };
type Ripple = { x: number; y: number; born: number; angle: number; size: number; power: number };

export type Scene = {
  canvas: HTMLCanvasElement;
  brain: HTMLImageElement;
  student: HTMLImageElement;
  sections: HTMLElement[];
  onSection: (i: number) => void;
};

const BRAIN_RATIO = 897 / 1100;
// Where the brain sits inside the student photo (1280 x 720 source pixels)
const HEAD = { x: 457, y: 112, w: 168 };
const MAX = 160;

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
uniform float brainAlpha, studentAlpha, inside, scale;
out vec4 o;

vec4 photo(sampler2D t, vec4 rc, vec2 q, vec2 dx, vec2 dy){
  vec2 uv = (q - rc.xy) / rc.zw;
  vec4 c = textureGrad(t, uv, dx / rc.zw, dy / rc.zw);
  // fade edges over one screen pixel so melted edges stay crisp
  vec2 aa = max(abs(dx) + abs(dy), vec2(1e-4));
  vec2 e = clamp(min(q - rc.xy, rc.xy + rc.zw - q) / aa + .5, 0., 1.);
  return c * e.x * e.y;
}

void main(){
  vec2 f = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res;
  vec2 pos = f * view;
  float v = texture(field, vec2(f.x, 1. - f.y)).r;
  float t = 6.2831853 * v;
  vec2 q = pos + vec2(sin(t), cos(t)) * v * 150. * scale;
  vec2 dx = dFdx(q), dy = dFdy(q);

  vec4 s = photo(studentTex, studentRect, q, dx, dy) * studentAlpha;
  vec4 b = photo(brainTex, brainRect, q, dx, dy) * brainAlpha;

  vec4 normal = b + s * (1. - b.a);
  // inside the head the brain glows through like an x-ray (screen blend)
  vec3 bc = b.rgb * .92;
  vec4 xray = vec4(s.rgb + bc * (1. - s.rgb), s.a + b.a * (1. - s.a));
  o = mix(normal, xray, inside);
}`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function createGL(canvas: HTMLCanvasElement, images: HTMLImageElement[]) {
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return p;
  };
  const field = program(FIELD_VS, FIELD_FS);
  const scene = program(SCENE_VS, SCENE_FS);
  const U = (n: string) => gl.getUniformLocation(scene, n);

  const data = new Float32Array(MAX * 5);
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

  const texture = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const textures = images.map((img) => {
    const t = texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  });

  const fieldTex = texture();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const fbo = gl.createFramebuffer();
  let fw = 0;
  let fh = 0;

  return (ripples: Ripple[], now: number, sy: number, brain: Box, student: Box, inside: number, scale: number) => {
    const vw = canvas.clientWidth;
    const vh = canvas.clientHeight;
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
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
    }

    // Pass 1: ripple field
    let n = 0;
    for (const r of ripples) {
      const t = (now - r.born) / 1000;
      if (t < 0) continue;
      const fade = 1 - ease(clamp((t - 2) / 0.6));
      data.set(
        [r.x, r.y - sy, ((600 - 410 * Math.exp(-t / 0.9)) * r.size) / 2, r.angle + 0.5 * t,
         0.5 * Math.exp(-t / 0.33) * fade * r.power],
        n++ * 5,
      );
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (n) {
      gl.useProgram(field);
      gl.uniform2f(gl.getUniformLocation(field, "res"), vw, vh);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 5);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.BLEND);
    }

    // Pass 2: scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.useProgram(scene);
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
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function startScene({ canvas, brain, student, sections, onSection }: Scene) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  let draw: ReturnType<typeof createGL> = null;
  let ripples: Ripple[] = [];
  let frame = 0;
  let last = 0;
  let progress = -1; // 0 = section 1, 1 = section 2, 2 = section 3
  let angle = 0;
  let scale = 1;
  let landed = false;
  let section = -1;
  let dead = false;
  const timers: number[] = [];

  const schedule = () => {
    if (!frame && !dead) frame = requestAnimationFrame(render);
  };

  const add = (x: number, y: number, size = scale, power = 1, born = performance.now()) => {
    if (reduced.matches || !draw) return;
    angle += 2.4;
    ripples.push({ x, y: y + window.scrollY, born, angle, size, power });
    if (ripples.length > MAX) ripples.shift();
    schedule();
  };

  const targetProgress = () => {
    const y = window.scrollY;
    const [a, b, c] = sections.map((s) => s.offsetTop);
    return y < b ? clamp((y - a) / (b - a)) : 1 + clamp((y - b) / (c - b));
  };

  const layout = () => {
    const vw = canvas.clientWidth;
    const vh = sections[0].offsetHeight;
    const portrait = window.matchMedia("(max-aspect-ratio: 1/1)").matches;
    const sr = student.getBoundingClientRect();

    const bw = portrait ? Math.min(vw * 0.94, vh * 0.46) : Math.min(vw * 0.48, vh * 0.86);
    const A = { cx: vw * (portrait ? 0.5 : 0.265), cy: vh * (portrait ? 0.29 : 0.52), w: bw };
    const B = { cx: vw * (portrait ? 0.52 : 0.735), cy: A.cy, w: bw };
    const k = sr.width / 1280;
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

    scale = clamp((bw * BRAIN_RATIO) / 500, 0.45, 1.8);
    return {
      brain: { x: cx - w / 2, y: cy - h / 2, w, h, a: 1 },
      student: { x: sr.left, y: sr.top, w: sr.width, h: sr.height, a: 1 },
      inside: second ? ease(clamp((progress - 1.7) / 0.3)) : 0,
    };
  };

  const render = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000) || 0.016;
    last = now;
    const target = targetProgress();
    if (progress < 0 || reduced.matches) progress = target;
    else progress += (target - progress) * (1 - Math.exp(-dt / 0.11));
    const moving = Math.abs(target - progress) > 0.0008;
    if (!moving) progress = target;

    const next = Math.round(target);
    if (next !== section) onSection((section = next));

    const s = layout();
    brain.style.width = `${s.brain.w}px`;
    brain.style.transform = `translate3d(${s.brain.x}px, ${s.brain.y}px, 0)`;

    // A splash when the brain arrives in the head
    if (progress > 1.97 && !landed) {
      landed = true;
      const cx = s.brain.x + s.brain.w / 2;
      const cy = s.brain.y + s.brain.h / 2;
      const size = clamp(s.brain.w / 420, 0.22, 0.6);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        add(cx + Math.cos(a) * s.brain.w * 0.5, cy + Math.sin(a) * s.brain.h * 0.5, size, 0.4, now + i * 18);
      }
    } else if (progress < 1.8) landed = false;

    ripples = ripples.filter((r) => now - r.born < 2600);
    draw?.(ripples, now, window.scrollY, s.brain, s.student, s.inside, scale);

    if (ripples.length || moving) schedule();
    else last = 0;
  };

  // Pointer and touch ripples
  let px = -99;
  let py = -99;
  let pt = 0;
  const drop = (x: number, y: number) => {
    const now = performance.now();
    if (Math.hypot(x - px, y - py) <= 1 || now - pt < 15) return;
    px = x;
    py = y;
    pt = now;
    add(x, y);
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "touch") drop(e.clientX, e.clientY);
  };
  const onTouch = (e: TouchEvent) => drop(e.touches[0].clientX, e.touches[0].clientY);
  const onLost = (e: Event) => {
    e.preventDefault();
    draw = null;
    ripples = [];
    root.classList.remove("gl");
  };

  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  canvas.addEventListener("webglcontextlost", onLost);
  const observer = new ResizeObserver(schedule);
  observer.observe(student);

  schedule();
  Promise.all([brain.decode(), student.decode()])
    .then(() => {
      if (dead) return;
      try {
        draw = createGL(canvas, [brain, student]);
      } catch (err) {
        console.warn(err);
      }
      if (!draw) return;
      root.classList.add("gl");
      schedule();
      // one opening sweep across the brain
      timers.push(window.setTimeout(() => {
        if (window.scrollY > 20) return;
        const r = brain.getBoundingClientRect();
        const now = performance.now();
        for (let i = 0; i <= 60; i++) {
          const p = i / 60;
          add(
            r.left - r.width * 0.05 + r.width * 1.1 * p,
            r.top + r.height * (0.5 + 0.22 * Math.sin(6.8 * p)),
            scale * 0.8, 0.55, now + p * 1100,
          );
        }
      }, 700));
    })
    .catch(() => {});

  return () => {
    dead = true;
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    observer.disconnect();
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    canvas.removeEventListener("webglcontextlost", onLost);
    root.classList.remove("gl");
  };
}
