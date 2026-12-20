"use client";

import { useEffect, useRef } from "react";

/**
 * Hero backdrop: slow, domain-warped sheets of violet light on near-black
 * indigo. Light gathers on the right so the copy sits on calm space. Rendered
 * at half resolution (the field is soft) with dithering against banding.
 *
 * - Renders a single still frame under prefers-reduced-motion.
 * - Pauses when scrolled out of view or when the tab is hidden.
 * - Falls back to the CSS gradient on the container if WebGL is unavailable.
 */

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_dpr;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + 3.1;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.25;
  float t = u_time * 0.035;

  // Domain warping: soft, folding sheets of light.
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 2.6 * q + vec2(1.7, 9.2) + t * 1.4), fbm(p + 2.6 * q + vec2(8.3, 2.8) - t * 1.1));
  float f = fbm(p + 2.2 * r);

  vec3 base = vec3(0.035, 0.03, 0.09);
  vec3 deep = vec3(0.12, 0.09, 0.36);
  vec3 brand = vec3(0.30, 0.26, 0.84);
  vec3 lilac = vec3(0.74, 0.70, 1.0);

  vec3 col = base;
  col = mix(col, deep, smoothstep(0.25, 0.75, f));
  col = mix(col, brand, smoothstep(0.4, 0.9, f * length(q) * 1.6) * 0.9);
  // Thin bright folds where the warped field crests.
  float crest = smoothstep(0.6, 0.95, r.x * f * 1.7);
  col = mix(col, lilac, crest * 0.65);

  // Light lives on the right; the copy side stays calm and dark.
  float side = smoothstep(0.15, 0.95, uv.x + (uv.y - 0.5) * 0.15);
  col = mix(base, col, 0.25 + 0.75 * side);

  // Gentle vignette and dithering against banding.
  vec2 v = uv - 0.5;
  col *= 1.0 - 0.45 * dot(v, v);
  col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0 * 2.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function HeroShader({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uDpr = gl.getUniformLocation(prog, "u_dpr");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = true;
    let start = performance.now() - 18_000; // start mid-drift so the first frame is composed
    let pausedAt = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * 0.5;
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const draw = (now: number) => {
      resize();
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uDpr, canvas.width / Math.max(1, canvas.clientWidth));
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };

    const play = () => {
      cancelAnimationFrame(raf);
      if (reduce.matches) {
        draw(start + 18_000);
        return;
      }
      if (pausedAt) {
        start += performance.now() - pausedAt;
        pausedAt = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      if (!pausedAt) pausedAt = performance.now();
    };
    const sync = () => (visible && !document.hidden ? play() : pause());

    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      sync();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => reduce.matches && draw(start + 18_000));
    ro.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    canvas.dataset.ready = "true";
    sync();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
