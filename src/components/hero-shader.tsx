"use client";

import { useEffect, useRef } from "react";

/**
 * Hero backdrop: an animated halftone. A grid of violet dots on near-black
 * indigo, each sized by a slowly flowing noise field, so light moves across
 * the hero as printed dots rather than fog. Light gathers on the right so the
 * copy sits on calm space. Rendered at full resolution so dot edges stay crisp.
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
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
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
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Light gathers to the right, so the copy on the left sits on a calm field.
// On narrow, tall heroes the copy spans the width, so the light keeps to the right edge.
float glowAt(vec2 uv, float aspect) {
  float from = aspect < 1.0 ? 0.74 : 0.5;
  return smoothstep(from, 1.0, uv.x) * (0.6 + 0.4 * smoothstep(0.0, 0.9, uv.y));
}

void main() {
  float cell = (u_res.x / u_dpr < 700.0 ? 6.0 : 7.0) * u_dpr;
  vec2 px = gl_FragCoord.xy;
  vec2 center = (floor(px / cell) + 0.5) * cell;
  vec2 uv = center / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = u_time * 0.045;

  // A slowly flowing field, sampled once per dot.
  vec2 q = vec2(fbm(p * 2.0 + vec2(t, -0.6 * t)), fbm(p * 2.0 + vec2(-0.7 * t, t) + 3.1));
  float f = fbm(p * 2.8 + q * 1.6 + vec2(0.4 * t, 0.0));
  float v = smoothstep(0.32, 0.64, f) * glowAt(uv, aspect);

  // Dot area follows the field; edges are anti-aliased over one device pixel.
  float r = min(0.5 * cell * sqrt(v) * 1.08, 0.42 * cell);
  float d = length(px - center);
  float ink = 1.0 - smoothstep(r - 0.8, r + 0.8, d);
  float pin = (1.0 - smoothstep(0.5 * u_dpr, 0.5 * u_dpr + 0.8, d)) * 0.5;

  vec3 bg = vec3(0.043, 0.035, 0.125);
  vec3 lo = vec3(0.40, 0.29, 0.96);
  vec3 hi = vec3(0.88, 0.85, 1.0);
  vec3 dotCol = mix(lo, hi, smoothstep(0.5, 1.0, v));

  vec2 puv = px / u_res;
  vec3 col = bg + lo * 0.10 * glowAt(puv, aspect);        // a faint wash behind the dots
  col += vec3(0.11, 0.09, 0.24) * pin;            // a fine grid where the field is empty
  col = mix(col, dotCol, ink);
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

    // The pattern drifts slowly, so 30 frames a second looks the same and halves the GPU work.
    let last = 0;
    const loop = (now: number) => {
      if (now - last >= 33) {
        last = now;
        draw(now);
      }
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
