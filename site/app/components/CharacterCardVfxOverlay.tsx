'use client';

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {CharacterVfxProfile} from '../../lib/character-vfx';

export type CharacterVfxTarget = {
  left: number;
  top: number;
  width: number;
  height: number;
  radius?: number;
  vfx: CharacterVfxProfile;
  pointerX: number;
  pointerY: number;
};

const PAD = 10;
const vertexSource = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_resolution, u_pointer;
uniform vec3 u_primary, u_secondary, u_accent;
uniform float u_time, u_pad, u_radius, u_mode, u_speed, u_intensity, u_seed, u_fade;
uniform vec2 u_size;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float crest(float phase, float sharpness) {
  return pow(0.5 + 0.5 * sin(phase), sharpness);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y) / u_resolution;
  vec2 pixel = uv * u_size;
  vec2 halfBox = u_size * 0.5 - u_pad;
  vec2 p = pixel - u_size * 0.5;
  vec2 q = abs(p) - halfBox + u_radius;
  float d_box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_radius;
  vec2 st = p / max(halfBox, vec2(1.0));
  float angle = atan(st.y, st.x + 0.00001);
  float t = u_time * u_speed + u_seed * 11.0;
  float orbit = crest(angle * 2.0 - t * 2.0, 8.0);
  float rim = 0.0;
  float surface = 0.0;

  if (u_mode < 0.5) {
    float petals = sin(angle * 16.0 + t) * 2.8;
    rim = exp(-abs(d_box - petals - 2.0) * 0.9) * crest(angle * 8.0, 3.0);
    surface = crest(length(st) * 22.0 - t * 1.4, 7.0) * (0.35 + 0.65 * orbit);
  } else if (u_mode < 1.5) {
    float slash = crest(st.x * 10.0 + st.y * 17.0 - t * 4.0, 15.0);
    rim = slash * exp(-abs(d_box - 2.0) * 0.32);
    surface = slash * noise(st * 8.0 + t);
  } else if (u_mode < 2.5) {
    vec2 ice = p * 0.14;
    float facets = min(abs(fract(ice.x + ice.y) - 0.5), abs(fract(ice.x - ice.y) - 0.5));
    float crystal = 1.0 - smoothstep(0.04, 0.15, facets);
    rim = crystal * exp(-abs(d_box) * 0.19) * (0.35 + 0.65 * orbit);
    surface = crystal * crest(st.y * 13.0 + st.x * 7.0 - t * 2.0, 9.0);
  } else if (u_mode < 3.5) {
    float jitter = noise(vec2(angle * 36.0, floor(t * 13.0))) * 10.0 - 4.0;
    rim = exp(-abs(d_box - jitter) * 1.25) * (0.3 + 0.7 * orbit);
    surface = crest(st.x * 12.0 + noise(st * 5.0 + t) * 9.0, 18.0);
  } else if (u_mode < 4.5) {
    rim = exp(-abs(d_box - 4.0) * 0.85) * crest(angle * 6.0 - t * 2.0, 12.0);
    surface = crest(length(st * vec2(1.0, 0.84)) * 28.0 - t * 2.0, 16.0)
              * crest(angle * 3.0 - t, 3.0);
  } else if (u_mode < 5.5) {
    float grain = noise(vec2(st.x * 28.0 - t * 4.0, st.y * 85.0 + t));
    rim = crest(angle * 7.0 - t * 3.0 + d_box * 0.5, 5.0) * exp(-abs(d_box) * 0.2);
    surface = grain * crest(st.y * 18.0 + st.x * 8.0 - t * 2.8, 6.0);
  } else if (u_mode < 6.5) {
    float ripple = sin(angle * 5.0 - t * 2.5) * 3.0;
    rim = exp(-abs(d_box - ripple - 2.0) * 0.65);
    surface = crest(length((pixel - u_pointer) / halfBox) * 24.0 - t * 3.0, 8.0);
  } else if (u_mode < 7.5) {
    float mist = noise(st * 4.0 + vec2(t * 0.2, -t * 0.4));
    float tendril = sin(angle * 11.0 + mist * 8.0 - t * 2.0);
    rim = exp(-abs(d_box - tendril * 5.0) * 0.55) * mist;
    surface = crest(st.x * 7.0 + mist * 11.0, 6.0) * mist;
  } else if (u_mode < 8.5) {
    vec2 sparks = (p + vec2(-t * 14.0, t * 46.0)) / vec2(14.0, 22.0);
    float spark = 1.0 - smoothstep(0.04, 0.15, length(fract(sparks) - 0.5));
    spark *= step(0.8, hash(floor(sparks)));
    rim = spark * exp(-abs(d_box) * 0.16);
    surface = spark + 0.35 * crest(st.y * 12.0 + t * 3.0, 9.0);
  } else {
    float tick = abs(fract((angle - t * 0.36) * 4.4563) - 0.5);
    float strokes = 1.0 - smoothstep(0.035, 0.135, tick);
    rim = strokes * (1.0 - smoothstep(2.2, 3.7, abs(d_box - 4.0)))
          + 0.45 * exp(-abs(d_box - 7.0) * 1.3);
    surface = crest(angle * 7.0 + t, 12.0) * crest(length(st) * 21.0 - t * 2.0, 10.0);
  }

  float border = exp(-abs(d_box) * 1.15) * (0.42 + 0.58 * orbit) + rim * 0.78;
  float inside = 1.0 - smoothstep(-12.0, -1.0, d_box);
  float portrait = mix(0.35, 1.0, smoothstep(0.35, 1.05, length(st)));
  float pointer = exp(-length(pixel - u_pointer) / 48.0);
  float wash = inside * portrait * (0.24 * surface + 0.24 * pointer);
  float edge = 1.0 - smoothstep(u_pad - 2.0, u_pad, d_box);
  vec3 borderColor = mix(u_primary, u_accent, min(1.0, orbit + rim * 0.4));
  vec3 washColor = mix(u_secondary, u_primary, max(pointer, 0.35));
  vec3 light = (borderColor * border + washColor * wash) * edge * u_fade * (u_intensity * 1.15);
  float alpha = clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
  gl_FragColor = vec4(min(light, vec3(1.0)), alpha);
}
`;

type Renderer = {
  draw: (target: CharacterVfxTarget, time: number, fade: number, speedScale?: number) => void;
  dispose: () => void;
};

function createWebGLRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false});
  if (!gl) return null;

  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
    const shader = gl.createShader(type);
    if (shader) {
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
        continue;
      }
      gl.deleteShader(shader);
    }
    gl.deleteProgram(program);
    return null;
  }
  gl.linkProgram(program);
  const buffer = gl.getProgramParameter(program, gl.LINK_STATUS) ? gl.createBuffer() : null;
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const names = ['time','resolution','size','pointer','pad','radius','mode','primary',
    'secondary','accent','speed','intensity','seed','fade'] as const;
  const u = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, 'u_' + name)])) as
    Record<(typeof names)[number], WebGLUniformLocation | null>;
  gl.uniform1f(u.pad, PAD);

  return {
    draw(target, time, fade, speedScale = 1) {
      const {width, height, vfx, pointerX, pointerY} = target;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.resolution, canvas.width, canvas.height);
      gl.uniform2f(u.size, width + 2 * PAD, height + 2 * PAD);
      gl.uniform2f(u.pointer, PAD + pointerX * width, PAD + pointerY * height);
      gl.uniform1f(u.radius, cardRadius(target));
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.mode, vfx.mode);
      gl.uniform3f(u.primary, ...vfx.primaryRgb);
      gl.uniform3f(u.secondary, ...vfx.secondaryRgb);
      gl.uniform3f(u.accent, ...vfx.accentRgb);
      gl.uniform1f(u.speed, vfx.speed * speedScale);
      gl.uniform1f(u.intensity, vfx.intensity);
      gl.uniform1f(u.seed, vfx.seed);
      gl.uniform1f(u.fade, fade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function cardRadius({width,height,radius = 0}: CharacterVfxTarget) {
  return Math.max(0, Math.min(radius, width / 2, height / 2));
}

function createFallback(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return {
    draw(target, time, fade, speedScale = 1) {
      const {width, height, pointerX, pointerY, vfx} = target;
      ctx.setTransform(canvas.width / (width + 2 * PAD), 0, 0, canvas.height / (height + 2 * PAD), 0, 0);
      ctx.clearRect(0, 0, width + 2 * PAD, height + 2 * PAD);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(PAD, PAD, width, height, cardRadius(target));
      ctx.strokeStyle = vfx.primaryHex;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = fade * (0.66 + 0.12 * Math.sin(time * vfx.speed * speedScale * 3 + vfx.seed));
      ctx.stroke();
      ctx.clip();
      const x = PAD + pointerX * width;
      const y = PAD + pointerY * height;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 96);
      glow.addColorStop(0, vfx.primaryHex);
      glow.addColorStop(1, vfx.secondaryHex + '00');
      ctx.globalAlpha = fade * 0.26;
      ctx.fillStyle = glow;
      ctx.fillRect(PAD, PAD, width, height);
      ctx.restore();
    },
    dispose() {},
  };
}

export default function CharacterCardVfxOverlay({target}: {target: CharacterVfxTarget | null}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useRef(target);
  const wake = useRef<(() => void) | null>(null);
  const [fallback, setFallback] = useState(false);

  useLayoutEffect(() => {
    active.current = target;
    wake.current?.();
  }, [target]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.style.display = 'none';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let renderer: Renderer | null = null;
    let lastTarget: CharacterVfxTarget | null = null;
    let frame = 0;
    let fade = 0;
    let elapsed = 0;
    let previousTime: number | undefined;

    function schedule() {
      if (!frame && !document.hidden && (active.current || fade > 0.01)) {
        frame = requestAnimationFrame(draw);
      }
    }

    function draw(now: number) {
      frame = 0;
      if (!canvas || document.hidden) return;
      if (!renderer) {
        renderer = fallback ? createFallback(canvas) : createWebGLRenderer(canvas);
        if (!renderer) {
          if (!fallback) setFallback(true);
          return;
        }
      }
      const current = active.current;
      if (current) lastTarget = current;
      const dt = previousTime === undefined ? 16 : Math.min(now - previousTime, 48);
      previousTime = now;
      elapsed += dt / 1000;
      fade += ((current ? 1 : 0) - fade) * (1 - Math.exp(-dt / (current ? 65 : 85)));
      if (!lastTarget || fade <= 0.01) {
        canvas.style.display = 'none';
        previousTime = undefined;
        lastTarget = null;
        return;
      }
      const {left, top, width, height} = lastTarget;
      const cssWidth = width + 2 * PAD;
      const cssHeight = height + 2 * PAD;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const pixelWidth = Math.ceil(cssWidth * dpr);
      const pixelHeight = Math.ceil(cssHeight * dpr);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      canvas.style.left = left - PAD + 'px';
      canvas.style.top = top - PAD + 'px';
      canvas.style.width = cssWidth + 'px';
      canvas.style.height = cssHeight + 'px';
      renderer.draw(lastTarget, elapsed % 1024, fade, reduced.matches ? 0.45 : 1);
      canvas.style.display = 'block';
      schedule();
    }

    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = undefined;
      if (canvas) canvas.style.display = 'none';
    }

    function updateAvailability() {
      if (document.hidden) {
        pause();
      } else {
        schedule();
      }
    }

    function handleContextLoss() {
      pause();
      setFallback(true);
    }

    wake.current = schedule;
    document.addEventListener('visibilitychange', updateAvailability);
    reduced.addEventListener('change', updateAvailability);
    canvas.addEventListener('webglcontextlost', handleContextLoss);
    schedule();
    return () => {
      pause();
      wake.current = null;
      document.removeEventListener('visibilitychange', updateAvailability);
      reduced.removeEventListener('change', updateAvailability);
      canvas.removeEventListener('webglcontextlost', handleContextLoss);
      renderer?.dispose();
    };
  }, [fallback]);

  return <canvas key={fallback ? '2d' : 'webgl'} ref={canvasRef} className="char-vfx-canvas" aria-hidden="true" />;
}
