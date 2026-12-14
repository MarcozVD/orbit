import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, PerspectiveCamera,
  Points, PointsMaterial, Scene, TorusKnotGeometry, WebGLRenderer,
} from "three";

type Stroke = number[][];
const circle = (x: number, y: number, r: number, arc = Math.PI * 2): Stroke =>
  Array.from({ length: 49 }, (_, i) => [x + r * Math.cos(i * arc / 48), y + r * Math.sin(i * arc / 48)]);
const bar = (x: number, height: number): Stroke =>
  [[x,-1], [x,height], [x + .52,height], [x + .52,-1], [x,-1]];

const profiles: Stroke[][] = [
  [
    [[-1.25,.65],[0,.98],[1.25,.65]], [[0,1.24],[0,-1]], [[-.8,-1],[.8,-1]],
    ...[-1, 1].flatMap(x => [
      [[x - .51,-.42],[x,.71],[x + .51,-.42],[x - .51,-.42]], circle(x,-.42,.51,-Math.PI),
    ]),
  ],
  [
    [[-1.65,.38],[0,1.15],[1.65,.38],[0,-.4],[-1.65,.38]],
    [[-1,-.01],[-1,-.65],[0,-1.1],[1,-.65],[1,-.01]],
    [[1.5,.3],[1.5,-.68]], circle(1.5,-.76,.1),
  ],
  [bar(-1.12,-.32), bar(-.26,.3), bar(.6,1.12), [[-1.4,-1.02],[1.4,-1.02]]],
  [
    Array.from({ length: 121 }, (_, i) => {
      const t = i * Math.PI / 60;
      return [1.42 * Math.sin(t) ** 3, .08 * (13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)) + .16];
    }),
    [[-1.65,.12],[-.58,.12],[-.32,.52],[0,-.53],[.3,.29],[.48,.12],[1.65,.12]],
  ],
];

// Sample by arc length so long straight edges and curves carry the same density.
const count = 7200;
function sample(strokes: Stroke[]) {
  let total = 0;
  const segments = strokes.flatMap(stroke => stroke.slice(1).map(([x,y], i) => {
    const [a,b] = stroke[i]!;
    const length = Math.hypot(x-a,y-b);
    total += length;
    return { a,b,x,y,length,end: total };
  }));
  const points = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const distance = total * (i % 360) / 360;
    const s = segments.find(segment => segment.end > distance)!;
    const f = (s.end - distance) / s.length;
    points.set([s.x + (s.a-s.x)*f, s.y + (s.b-s.y)*f, .026 * (Math.floor(i / 360)-9.5)], i*3);
  }
  return points;
}

export function createSculpture(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, .1, 20);
  const knot = new TorusKnotGeometry(.83, .28, 359, 19);
  const shapes = [...profiles.map(sample), knot.getAttribute("position").array];
  knot.dispose();
  let shape = Number(canvas.dataset.shape);
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(shapes[shape]!), 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    new Color().setHSL(.61 - .06 * i / count, 1, .38 + .48 * i / count).toArray(colors, i*3);
  }
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  const material = new PointsMaterial({
    size: .034, transparent: true, opacity: .66, vertexColors: true,
    blending: AdditiveBlending, depthWrite: false,
  });
  const cloud = new Points(geometry, material);
  cloud.frustumCulled = false;
  scene.add(cloud);
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = Math.max(4.7, 5.6 / camera.aspect);
    camera.updateProjectionMatrix();
  });
  resize.observe(canvas);
  let pointer = 0;
  let time = 0;
  let last = 0;
  let transition = 0;
  const move = (event: PointerEvent) => { pointer = event.offsetX / canvas.clientWidth - .5; };
  const leave = () => { pointer = 0; };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);
  const draw = (now: number) => {
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    time += dt;
    if (Number(canvas.dataset.shape) !== shape) {
      shape = Number(canvas.dataset.shape);
      transition = .85;
    }
    if (transition > 0) {
      transition -= dt;
      const target = shapes[shape]!;
      const weight = transition <= 0 ? 1 : 1 - Math.exp(-9 * dt);
      for (let i = 0; i < target.length; i++) position.array[i] += (target[i] - position.array[i]) * weight;
      position.needsUpdate = true;
    }
    const scroll = canvas.getBoundingClientRect().top / innerHeight - .35;
    cloud.rotation.x = .18 * Math.sin(time * .6) + scroll * .48;
    const yaw = shape === 4 ? time * .28 : .38 * Math.cos(time * .55) + scroll * .5;
    cloud.rotation.y += (yaw + pointer - cloud.rotation.y) * .09;
    renderer.render(scene, camera);
  };
  const visibility = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry?.isIntersecting ? draw : null));
  visibility.observe(canvas);
  return { dispose() {
    visibility.disconnect();
    resize.disconnect();
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerleave", leave);
    renderer.setAnimationLoop(null);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
  } };
}
