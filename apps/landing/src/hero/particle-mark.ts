import { layoutOrb } from "./orb.ts";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  LinearFilter,
  Matrix3,
  Matrix4,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from "three";
import { GLYPHS, MARK, sampleMark } from "../lib/orbit-shape.ts";

/**
 * The hero's ASCII mark: thousands of glyph sprites that assemble into Orbit's icon,
 * swirl around the pointer and break apart as the page scrolls. No React in here:
 * the component owns the lifecycle and drives it with `assemble`, `progress` and `pointer`.
 */
export interface ParticleMark {
  /** 0 = scattered, 1 = the finished mark (the intro tween drives it). */
  assemble: (value: number) => void;
  /** 0 = mark at rest, 1 = fully broken apart (scroll-scrubbed). */
  progress: (value: number) => void;
  /** Pointer in normalised device coordinates, or null when it leaves. */
  pointer: (ndc: { x: number; y: number } | null) => void;
  pause: (paused: boolean) => void;
  resize: () => void;
  dispose: () => void;
  /** Particles drawn right now (the adaptive budget), for measuring. */
  drawn: () => number;
}

const vertex = /* glsl */ `
  attribute vec3 aTarget;
  attribute vec3 aScatter;
  attribute float aGlyph;
  attribute float aSeed;
  attribute float aPart;
  uniform float uTime;
  uniform float uAssemble;
  uniform float uBreak;
  uniform vec2 uMouse;
  uniform vec2 uScreenScale;
  uniform float uMouseOn;
  uniform float uSize;
  uniform float uPixel;
  uniform mat3 uTilt;
  uniform float uRing;
  uniform float uOrbit;
  varying float vGlyph;
  varying float vAlpha;
  varying float vAccent;

  float easeOut(float t) { return 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), 4.0); }

  void main() {
    vec3 home = aTarget;
    float time = uTime;
    float light = 0.0;
    if (aPart < 0.5 || (aPart > 1.5 && aPart < 2.5)) {
      // Flow along two crossing waves. Nearby cells travel together, leaving gaps
      // between crests where the background shows through the character grid.
      float radius = aPart < 0.5 ? ${MARK.core} : ${MARK.moon};
      vec3 q = home / radius;
      float phase = time * 1.12 + q.y * 4.2 + sin(q.x * 3.7 - time * .9);
      float ripple = sin(q.x * 4. + q.z * 2.8 - time + cos(phase));
      float crest = sin(phase + ripple * .55);
      home *= 1.0 + .078 * crest + .037 * ripple;
      home.xy += radius * vec2(.086 * sin(phase), .056 * ripple);
      home.z += radius * .14 * cos(phase);
      light = .5 + .5 * sin(phase * 1.65 + q.z * 3. + ripple);
      if (aPart > 1.5) {
        home += uTilt * vec3(uRing * cos(uOrbit), uRing * sin(uOrbit), 0.);
        light = .58 + .42 * light;
      }
    } else if (aPart < 1.5) {
      // Braided currents share the moon's tilted orbital plane.
      float theta = aTarget.x + time * .18;
      float lane = aTarget.y;
      float wave = sin(theta * 4. - time * 1.7 + lane * 3.);
      float radius = uRing + lane * .29 + wave * .074 + .026 * sin(8. * theta + time);
      float height = .11 * cos(theta * 3. + lane * 5. + time) + .04 * (aTarget.z - .5);
      home = uTilt * vec3(radius * cos(theta), radius * sin(theta), height);
      light = .5 + .5 * cos(lane * 13. + 2. * wave + theta * 3. - time);
    } else {
      home.x += sin(time * .15 + aSeed * 30.) * .25;
    }

    float delay = aSeed * 0.45;
    float a = easeOut((uAssemble - delay) / (1.0 - 0.45));
    vec3 p = mix(aScatter, home, a);

    // Breaking apart: a staggered flight towards the scatter shell, with a twist.
    float b = smoothstep(aSeed * 0.5, aSeed * 0.5 + 0.5, uBreak);
    float ang = b * (1.4 + aSeed * 2.0);
    vec3 twisted = vec3(p.x * cos(ang) - p.z * sin(ang), p.y, p.x * sin(ang) + p.z * cos(ang));
    p = mix(p, mix(twisted, aScatter * vec3(1.1, 1.1, 1.5), b * 0.85), b);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    // Rotate in projected space so the near and far sides of the orbit react
    // under the cursor. Rotation preserves radius, even at the very centre.
    vec2 delta = (gl_Position.xy / max(gl_Position.w, .1) - uMouse) * uScreenScale;
    float r2 = dot(delta, delta);
    float influence = uMouseOn * exp(-r2) * (1. - smoothstep(.0, .55, uBreak)) * a;
    float twist = influence * (.64 + .18 * sin(time * 3. - r2 * 2.));
    float c = cos(twist), s = sin(twist);
    vec2 rotated = mat2(c, s, -s, c) * delta;
    gl_Position.xy += (rotated - delta) / uScreenScale * gl_Position.w;

    float size = aPart > 2.5 ? .65 : aPart > 1.5 ? .68 : aPart > .5 ? .83 : .97;
    gl_PointSize = min(32., uSize * uPixel * size * (1. + influence * .12) / max(.1, -mv.z));

    // Character density and brightness track the current, not a random flicker.
    vGlyph = mod(aGlyph + floor(light * 3. + influence), ${GLYPHS.length}.0);
    vAlpha = (aPart > 2.5 ? .19 : .46 + .54 * light) * clamp(a * 1.3, 0., 1.) * (1. - b * .65);
    vAccent = min(1., light + influence * .24);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uInk;
  uniform vec3 uAccent;
  varying float vGlyph;
  varying float vAlpha;
  varying float vAccent;
  void main() {
    vec2 uv = vec2((vGlyph + gl_PointCoord.x) / ${GLYPHS.length}.0, 1.0 - gl_PointCoord.y);
    float ink = texture2D(uAtlas, uv).a;
    if (ink < 0.08) discard;
    gl_FragColor = vec4(mix(uInk, uAccent, clamp(vAccent, 0.0, 1.0)), ink * vAlpha);
  }
`;

/** A one-row atlas of the glyphs, drawn with the page's mono font. */
function glyphAtlas(): CanvasTexture {
  const cell = 64;
  const canvas = document.createElement("canvas");
  canvas.width = cell * GLYPHS.length;
  canvas.height = cell;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `500 ${cell * 0.78}px "Geist Mono", ui-monospace, monospace`;
    GLYPHS.forEach((g, i) => ctx.fillText(g, i * cell + cell / 2, cell / 2 + 2));
  }
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  return texture;
}

function tiltMatrix(): Matrix3 {
  const m = new Matrix4().makeRotationZ(MARK.tiltZ).multiply(new Matrix4().makeRotationX(MARK.tiltX));
  return new Matrix3().setFromMatrix4(m);
}

/**
 * Budget: the mark starts with `start` particles and grows towards `max` only while frames stay
 * fast; slow frames shrink it again. Pixel ratio is capped at 1.5 (fill rate is the real cost).
 */
export function createParticleMark(canvas: HTMLCanvasElement, opts: { start: number; max: number; ink: string; accent: string }): ParticleMark {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  const pixel = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixel);
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  const data = sampleMark(opts.max);
  layoutOrb(data);
  const floor = Math.min(2400, opts.start);
  let drawn = Math.min(opts.start, data.count);
  const geometry = new BufferGeometry();
  // `position` is required by three for bounds; the shader uses the target/scatter pair.
  geometry.setAttribute("position", new BufferAttribute(data.target, 3));
  geometry.setAttribute("aTarget", new BufferAttribute(data.target, 3));
  geometry.setAttribute("aScatter", new BufferAttribute(data.scatter, 3));
  geometry.setAttribute("aGlyph", new BufferAttribute(data.glyph, 1));
  geometry.setAttribute("aSeed", new BufferAttribute(data.seed, 1));
  geometry.setAttribute("aPart", new BufferAttribute(data.part, 1));

  const atlas = glyphAtlas();
  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uAssemble: { value: 0 },
      uBreak: { value: 0 },
      uMouse: { value: new Vector2() },
      uMouseOn: { value: 0 },
      uScreenScale: { value: new Vector2(1, 1) },
      uSize: { value: 125 },
      uPixel: { value: pixel },
      uTilt: { value: tiltMatrix() },
      uRing: { value: MARK.ring },
      uOrbit: { value: 0 },
      uAtlas: { value: atlas },
      uInk: { value: new Color(opts.ink).convertLinearToSRGB() },
      uAccent: { value: new Color(opts.accent).convertLinearToSRGB() },
    },
  });
  geometry.setDrawRange(0, drawn);
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const group = new Group();
  group.add(points);
  scene.add(group);

  // Keep the pointer in screen coordinates while the camera and the globe move.
  const aim = new Vector2();
  let aimOn = 0;
  let broken = 0;
  let baseZ = 12;
  let raf = 0;
  let running = false;
  let visible = false;
  let paused = false;
  let elapsed = 0;

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Off-axis projection keeps the globe round while leaving room for the copy.
    const stacked = w < 800;
    const diameter = stacked ? Math.min(w * 0.86, h * 0.45) : Math.min(w * 0.49, h * 0.93);
    // NDC spans two units. Keep the swirl circular at every aspect ratio.
    material.uniforms.uScreenScale.value.set(w, h).multiplyScalar(1 / (.25 * diameter));
    baseZ = 8.7 * h / diameter;
    camera.position.z = baseZ;
    camera.setViewOffset(w, h, stacked ? 0 : -w * 0.222, stacked ? h * 0.21 : 0, w, h);
    material.uniforms.uSize.value = baseZ * Math.min(16, Math.max(8, diameter / 50));
    camera.updateProjectionMatrix();
  };

  // Adaptive budget: every 45 frames, compare the average frame time with the 60 fps budget.
  let frames = 0;
  let spent = 0;
  let last = performance.now();
  const adapt = (now: number) => {
    const dt = now - last;
    last = now;
    if (dt > 250) return; // came back from a pause: not a real frame
    frames += 1;
    spent += dt;
    if (frames < 45) return;
    const avg = spent / frames;
    frames = 0;
    spent = 0;
    const next = avg < 13 ? drawn + 600 : avg > 21 ? drawn - 700 : drawn;
    const clamped = Math.max(floor, Math.min(data.count, next));
    if (clamped !== drawn) {
      drawn = clamped;
      geometry.setDrawRange(0, drawn);
    }
  };

  const tick = () => {
    if (!running) return;
    const now = performance.now();
    const dt = Math.min(now - last, 80);
    elapsed += dt;
    adapt(now);
    const t = elapsed / 1000;
    const u = material.uniforms;
    u.uTime!.value = t;
    const mouse = u.uMouse!.value as Vector2;
    mouse.lerp(aim, 1 - Math.exp(-dt / 50));
    u.uMouseOn!.value += (aimOn - (u.uMouseOn!.value as number)) * (1 - Math.exp(-dt / 110));
    u.uOrbit.value = -.68 + t * .16 + broken * 2;
    // A slow idle sway, and the scroll turns the whole mark on its way out.
    group.rotation.y = Math.sin(t * 0.25) * 0.12 + broken * 1.1;
    group.rotation.x = Math.sin(t * 0.18) * 0.06 - broken * 0.35;
    camera.position.z += (baseZ - broken * 6 - camera.position.z) * 0.12;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };

  const sync = () => {
    const active = visible && !paused && !document.hidden;
    if (active === running) return;
    running = active;
    if (running) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    } else cancelAnimationFrame(raf);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    sync();
  });
  resize();
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", sync);

  return {
    pause(value) {
      paused = value;
      sync();
    },
    assemble: (value) => {
      material.uniforms.uAssemble!.value = value;
    },
    progress: (value) => {
      broken = value;
      material.uniforms.uBreak!.value = value;
    },
    pointer: (ndc) => {
      if (!ndc) {
        aimOn = 0;
        return;
      }
      aim.set(ndc.x, ndc.y);
      // Re-entry must not draw a trail from the previous side of the hero.
      if (!aimOn) {
        material.uniforms.uMouse.value.copy(aim);
        material.uniforms.uMouseOn.value = 0;
      }
      aimOn = 1;
    },
    resize() {
      resize();
      if (paused) renderer.render(scene, camera);
    },
    drawn: () => drawn,
    dispose: () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", sync);
      visibility.disconnect();
      geometry.dispose();
      material.dispose();
      atlas.dispose();
      renderer.dispose();
    },
  };
}
