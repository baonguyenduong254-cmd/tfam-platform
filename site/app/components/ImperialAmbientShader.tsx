'use client';

import {useEffect,useMemo,useRef,type CSSProperties} from 'react';
import {
  resolveAmbientBudget,
  resolveAmbientPalette,
  type AmbientVariant,
} from '../../lib/engine/ambient-shader';
import {seeded} from '../../lib/engine/quality';

const BG_VERTEX = `attribute vec2 aPos;
varying vec2 vUv;
void main(){
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BG_FRAGMENT = `precision mediump float;
varying vec2 vUv;
uniform vec2 uSize;
uniform float uTime;
uniform vec2 uPointer;
uniform vec3 uBase;
uniform vec3 uGlow;
uniform vec3 uAccent;
uniform float uMistDensity;

float hash(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main(){
  vec2 uv = vUv;
  vec2 aspect = vec2(uSize.x / max(1.0, uSize.y), 1.0);
  float t = uTime * 0.085;
  vec2 pOffset = (uPointer - 0.5) * 0.06;

  // Two-octave atmospheric chiaroscuro mist with depth parallax
  vec2 nCoord = (uv + pOffset) * vec2(2.8, 2.0) + vec2(t * 0.55, -t * 0.30);
  float n1 = noise(nCoord);
  float n2 = noise((uv - pOffset * 0.6) * vec2(5.4, 3.8) + vec2(-t * 0.38, t * 0.24) + n1 * 0.65);
  float mist = (n1 * 0.58 + n2 * 0.42);

  // Soft volumetric glow wells + interactive pointer radiance
  float horizonGlow = exp(-length((uv - vec2(0.28 + pOffset.x * 1.6, 0.26 + pOffset.y * 1.4)) * aspect) * 1.65);
  float secondaryGlow = exp(-length((uv - vec2(0.76 - pOffset.x * 1.2, 0.78 - pOffset.y)) * aspect) * 1.9);
  float pointerHalo = exp(-length((uv - uPointer) * aspect) * 2.4) * 0.22;

  float edgeFade = smoothstep(0.95, 0.12, length((uv - 0.5) * vec2(1.15, 1.05)));
  float mistLayer = clamp((mist - 0.22) * uMistDensity * 1.35, 0.0, 1.0);

  vec3 col = mix(uBase, uGlow, clamp(horizonGlow * 0.72 + secondaryGlow * 0.55 + mistLayer * 0.55, 0.0, 1.0));
  col += uAccent * (pointerHalo * 0.48 + mistLayer * 0.09);
  col = mix(uBase * 0.72, col, clamp(edgeFade + 0.35, 0.0, 1.0));

  float alpha = clamp(0.18 + mistLayer * 0.38 + horizonGlow * 0.24 + pointerHalo, 0.0, 0.72);
  gl_FragColor = vec4(col, alpha);
}`;

const PARTICLE_VERTEX = `attribute vec4 aSeed; // x, y, depth, phase
uniform vec2 uSize;
uniform float uTime;
uniform vec2 uPointer;
uniform float uDpr;
varying float vDepth;
varying float vTwinkle;

void main(){
  vec2 base = aSeed.xy;
  float depth = aSeed.z;
  float phase = aSeed.w;
  float t = uTime * (0.14 + depth * 0.22);

  // Curl-like calm orbital drift + gentle upward thermal buoyancy
  vec2 pos = vec2(
    fract(base.x + sin(t * 0.8 + phase * 6.2831) * (0.025 + depth * 0.03)),
    fract(base.y + t * (0.018 + depth * 0.028) + cos(t * 0.65 + phase * 4.1) * 0.015)
  );

  // Depth-scaled mouse parallax + soft repulsion wake
  vec2 pShift = (uPointer - 0.5) * (0.025 + depth * 0.055);
  pos += pShift;
  vec2 aspect = vec2(uSize.x / max(1.0, uSize.y), 1.0);
  vec2 delta = (pos - uPointer) * aspect;
  float dist = length(delta);
  float repel = (1.0 - smoothstep(0.0, 0.20, dist)) * 0.045 * (0.4 + depth);
  pos += normalize(delta + vec2(0.0001)) * repel;

  vec2 clip = pos * 2.0 - 1.0;
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = (1.8 + depth * 4.2) * uDpr;

  vDepth = depth;
  vTwinkle = 0.42 + 0.58 * pow(sin(uTime * (0.85 + depth * 0.7) + phase * 12.0) * 0.5 + 0.5, 2.0);
}`;

const PARTICLE_FRAGMENT = `precision mediump float;
varying float vDepth;
varying float vTwinkle;
uniform vec3 uParticleTint;

void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if(r > 1.0) discard;
  // Soft core + optical bokeh falloff
  float core = smoothstep(1.0, 0.08, r);
  float glow = core * core * (0.45 + 0.55 * vDepth);
  float alpha = glow * vTwinkle * (0.28 + 0.36 * vDepth);
  gl_FragColor = vec4(uParticleTint * (0.8 + 0.35 * vDepth), alpha);
}`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/**
 * Unified single-context WebGL shader combining volumetric atmospheric mist
 * (Pass 1) and Vertex-Shader GPU particles (Pass 2) with zero per-particle CPU cost.
 */
export default function ImperialAmbientShader({
  variant = 'obsidian',
  factionId,
  className = '',
  particles = true,
}: {
  variant?: AmbientVariant;
  factionId?: string;
  className?: string;
  particles?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = useMemo(() => resolveAmbientPalette(variant, factionId), [variant, factionId]);
  const paletteRef = useRef(palette);
  paletteRef.current = palette;

  const fallbackStyle = useMemo<CSSProperties>(() => {
    const toCss = (c: [number, number, number], a: number) =>
      `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;
    return {
      background: `radial-gradient(ellipse 74% 58% at 24% 22%, ${toCss(palette.glow, 0.42)}, transparent 70%), radial-gradient(ellipse 62% 52% at 78% 76%, ${toCss(palette.accent, 0.14)}, transparent 74%)`,
    };
  }, [palette]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const bgProg = createProgram(gl, BG_VERTEX, BG_FRAGMENT);
    const ptProg = particles ? createProgram(gl, PARTICLE_VERTEX, PARTICLE_FRAGMENT) : null;
    if (!bgProg) return;

    const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');
    const lowMem =
      typeof navigator !== 'undefined' &&
      'deviceMemory' in navigator &&
      Number((navigator as {deviceMemory?: number}).deviceMemory || 8) <= 4;

    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const budget = resolveAmbientBudget({
      width: window.innerWidth,
      dpr: window.devicePixelRatio || 1,
      reducedMotion: reduceQuery.matches,
      lowMemory: lowMem,
    });

    const pCount = particles ? budget.particleCount : 0;
    let ptBuf: WebGLBuffer | null = null;
    if (ptProg && pCount > 0) {
      const seeds = new Float32Array(pCount * 4);
      for (let i = 0; i < pCount; i++) {
        seeds[i * 4] = seeded(i * 4 + 11);
        seeds[i * 4 + 1] = seeded(i * 4 + 23);
        seeds[i * 4 + 2] = seeded(i * 4 + 37);
        seeds[i * 4 + 3] = seeded(i * 4 + 53);
      }
      ptBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf);
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    }

    const bgPosLoc = gl.getAttribLocation(bgProg, 'aPos');
    const bgSizeLoc = gl.getUniformLocation(bgProg, 'uSize');
    const bgTimeLoc = gl.getUniformLocation(bgProg, 'uTime');
    const bgPointerLoc = gl.getUniformLocation(bgProg, 'uPointer');
    const bgBaseLoc = gl.getUniformLocation(bgProg, 'uBase');
    const bgGlowLoc = gl.getUniformLocation(bgProg, 'uGlow');
    const bgAccentLoc = gl.getUniformLocation(bgProg, 'uAccent');
    const bgMistLoc = gl.getUniformLocation(bgProg, 'uMistDensity');

    const ptSeedLoc = ptProg ? gl.getAttribLocation(ptProg, 'aSeed') : -1;
    const ptSizeLoc = ptProg ? gl.getUniformLocation(ptProg, 'uSize') : null;
    const ptTimeLoc = ptProg ? gl.getUniformLocation(ptProg, 'uTime') : null;
    const ptPointerLoc = ptProg ? gl.getUniformLocation(ptProg, 'uPointer') : null;
    const ptDprLoc = ptProg ? gl.getUniformLocation(ptProg, 'uDpr') : null;
    const ptTintLoc = ptProg ? gl.getUniformLocation(ptProg, 'uParticleTint') : null;

    let rafId = 0;
    let visible = true;
    let stopped = false;
    let lastTs = 0;
    let elapsed = 0;
    let curPx = 0.5;
    let curPy = 0.5;
    let targetPx = 0.5;
    let targetPy = 0.5;
    let effectiveDpr = 1;

    gl.enable(gl.BLEND);

    const drawFrame = () => {
      if (stopped) return;
      const pal = paletteRef.current;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      // Pass 1: Atmospheric backdrop mist & chiaroscuro glow
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(bgProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(bgPosLoc);
      gl.vertexAttribPointer(bgPosLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(bgSizeLoc, canvas.width, canvas.height);
      gl.uniform1f(bgTimeLoc, elapsed);
      gl.uniform2f(bgPointerLoc, curPx, curPy);
      gl.uniform3f(bgBaseLoc, pal.base[0], pal.base[1], pal.base[2]);
      gl.uniform3f(bgGlowLoc, pal.glow[0], pal.glow[1], pal.glow[2]);
      gl.uniform3f(bgAccentLoc, pal.accent[0], pal.accent[1], pal.accent[2]);
      gl.uniform1f(bgMistLoc, pal.mistDensity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 2: GPU vertex-shader particle field in the same WebGL context
      if (ptProg && ptBuf && pCount > 0 && ptSeedLoc >= 0) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(ptProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf);
        gl.enableVertexAttribArray(ptSeedLoc);
        gl.vertexAttribPointer(ptSeedLoc, 4, gl.FLOAT, false, 0, 0);
        gl.uniform2f(ptSizeLoc, canvas.width, canvas.height);
        gl.uniform1f(ptTimeLoc, elapsed);
        gl.uniform2f(ptPointerLoc, curPx, curPy);
        gl.uniform1f(ptDprLoc, effectiveDpr);
        gl.uniform3f(ptTintLoc, pal.particleTint[0], pal.particleTint[1], pal.particleTint[2]);
        gl.drawArrays(gl.POINTS, 0, pCount);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (stopped || document.hidden || !visible) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const speed = reduceQuery.matches ? 0.25 : budget.timeScale;
      elapsed += dt * speed;
      // Exponential pointer smoothing on GPU uniform only (zero React state changes)
      const follow = 1 - Math.exp(-6.5 * dt);
      curPx += (targetPx - curPx) * follow;
      curPy += (targetPy - curPy) * follow;
      drawFrame();
      if (budget.animate) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const syncLoop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
      if (stopped || document.hidden || !visible) return;
      if (!budget.animate) {
        drawFrame();
        return;
      }
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const updateSize = () => {
      const b = resolveAmbientBudget({
        width: window.innerWidth,
        dpr: window.devicePixelRatio || 1,
        reducedMotion: reduceQuery.matches,
        lowMemory: lowMem,
      });
      const scale = b.maxDpr * b.renderScale;
      effectiveDpr = scale;
      const nextW = Math.max(1, Math.round(canvas.clientWidth * scale));
      const nextH = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        gl.viewport(0, 0, nextW, nextH);
      }
      if (!visible || !b.animate) {
        drawFrame();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetPx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      targetPy = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    };

    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        syncLoop();
      },
      {rootMargin: '80px 0px'},
    );
    io.observe(canvas);

    const onContextLost = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
    };

    document.addEventListener('visibilitychange', syncLoop);
    window.addEventListener('pointermove', onPointerMove, {passive: true});
    reduceQuery.addEventListener?.('change', syncLoop);
    canvas.addEventListener('webglcontextlost', onContextLost);

    updateSize();
    syncLoop();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', syncLoop);
      window.removeEventListener('pointermove', onPointerMove);
      reduceQuery.removeEventListener?.('change', syncLoop);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (quadBuf) gl.deleteBuffer(quadBuf);
      if (ptBuf) gl.deleteBuffer(ptBuf);
      gl.deleteProgram(bgProg);
      if (ptProg) gl.deleteProgram(ptProg);
    };
  }, [particles]);

  return (
    <div className={'tfam-ambient-host ' + className} style={fallbackStyle} aria-hidden="true">
      <canvas ref={canvasRef} className="tfam-ambient-canvas" />
    </div>
  );
}
