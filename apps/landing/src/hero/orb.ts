import {
  AdditiveBlending, BufferGeometry, Group, Line, LineBasicMaterial, Matrix3,
  Mesh, ShaderMaterial, SphereGeometry, Vector3,
} from "three";
import { MARK } from "../lib/orbit-shape.ts";

/** Depth-writing shells hide the far side of the particle field and the orbital paths. */
export function createOrb(tilt: Matrix3) {
  const root = new Group();
  const sphere = new SphereGeometry(1, 80, 48);
  const surface = new ShaderMaterial({
    uniforms: { coverage: { value: 0 } },
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        n = normalMatrix * normal;
        eye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      uniform float coverage;
      void main() {
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
        if (grain >= coverage) discard;
        vec3 normal = normalize(n);
        float rim = 1. - max(0., dot(normal, normalize(eye)));
        float light = max(0., dot(normal, normalize(vec3(-.52, .78, .25))));
        vec3 color = vec3(.006, .018, .075)
          + vec3(.035, .19, .85) * (light * light + pow(rim, 2.))
          + vec3(.54, .84, 1.) * pow(rim, 4.) * (.45 + light);
        gl_FragColor = vec4(color + grain * .025, 1.);
      }`,
  });
  const planet = new Mesh(sphere, surface);
  const moon = new Mesh(sphere, surface);
  planet.scale.setScalar(MARK.core * 0.96);
  moon.scale.setScalar(MARK.moon * 0.93);
  root.add(planet, moon);

  const paths = [0.78, 0.94, 1, 1.06, 1.29, 1.65].map((scale) => {
    const radius = MARK.ring * scale;
    const vertices = Array.from({ length: 257 }, (_, i) => {
      const angle = i * Math.PI / 128;
      return new Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(radius).applyMatrix3(tilt);
    });
    const line = new Line(new BufferGeometry().setFromPoints(vertices), new LineBasicMaterial({
      color: 0x689fff, transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    root.add(line);
    return { line, strength: scale === 1 ? 0.95 : scale > 1.1 ? 0.19 : 0.37 };
  });

  return {
    root,
    moonPosition: moon.position,
    update(angle: number, coverage: number) {
      moon.position.set(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(MARK.ring).applyMatrix3(tilt);
      root.visible = coverage > 0;
      surface.uniforms.coverage.value = coverage;
      for (const { line, strength } of paths) line.material.opacity = strength * coverage;
    },
    dispose() {
      sphere.dispose();
      surface.dispose();
      for (const { line } of paths) {
        line.geometry.dispose();
        line.material.dispose();
      }
    },
  };
}
