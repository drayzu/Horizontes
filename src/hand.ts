import * as THREE from 'three';
import { FULLSCREEN } from './glsl';

/**
 * Two small memories on the GPU: what the hand stirs in the light (a field over the screen that
 * carries itself along and calms down) and the rings it leaves in the sea (the wave equation on a
 * square of water that travels with the journey).
 */
const target = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

export function createHand(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; scene.add(quad);
  const pass = (uniforms: Record<string, THREE.IUniform>, frag: string) => new THREE.ShaderMaterial({ uniforms, vertexShader: FULLSCREEN, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false });
  const run = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => { quad.material = m; const was = renderer.getRenderTarget(); renderer.setRenderTarget(to); renderer.render(scene, cam); renderer.setRenderTarget(was); };

  let a = target(160, 90), b = target(160, 90);
  const field = pass({ tP: { value: null }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uDt: { value: .016 }, uAspect: { value: 1.7 }, uHold: { value: 0 }, uBurst: { value: 0 } }, /* glsl */ `
    uniform sampler2D tP; uniform vec2 uA, uB; uniform float uDt, uAspect, uHold, uBurst; varying vec2 vUv;
    void main() {
      vec2 k = vec2(uAspect, 1.0);
      vec3 v = texture2D(tP, vUv - texture2D(tP, vUv).xy / k * uDt * 1.6).xyz;
      v *= exp(-uDt * vec3(0.95, 0.95, 1.5)); // (it takes its time to settle)
      vec2 p = vUv * k, a = uA * k, b = uB * k, ab = b - a;
      float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
      vec2 d = p - a - ab * t; float g = exp(-dot(d, d) / 0.019), m = min(length(ab), 0.05);
      // a breath, not a push: wide, light, and it never piles up
      float calm = 1.0 / (1.0 + dot(v.xy, v.xy) * 160.0);
      v.xy += (ab * 0.62 + normalize(d + 1e-5) * m * 0.22) * g * calm;
      v.z += g * m * 1.5;
      vec2 c = p - b; float r = length(c);
      v.xy -= c * uHold * uDt * 2.0 * exp(-r * r / 0.10); v.z += uHold * uDt * 0.9 * exp(-r * r / 0.03);
      v.xy += normalize(c + 1e-5) * uBurst * 0.12 * exp(-r * r / 0.05); v.z += uBurst * 0.4 * exp(-r * r / 0.03);
      gl_FragColor = vec4(clamp(v, vec3(-0.22, -0.22, 0.0), vec3(0.22, 0.22, 0.8)), 1.0);
    }`);

  let wa = target(256, 256), wb = target(256, 256);
  const SIDE = 30; // metres of sea it covers
  const center = new THREE.Vector2(1e5, 0);
  const drops: THREE.Vector4[] = Array.from({ length: 6 }, () => new THREE.Vector4());
  let pending: THREE.Vector4[] = [];
  const wave = pass({ tP: { value: null }, uShift: { value: new THREE.Vector2() }, uDrop: { value: drops }, uBack: { value: 0 } }, /* glsl */ `
    uniform sampler2D tP; uniform vec2 uShift; uniform vec4 uDrop[6]; uniform float uBack; varying vec2 vUv;
    void main() {
      vec2 e = vec2(1.0 / 256.0, 0.0), u = vUv + uShift; vec4 m = uBack > 0.5 ? vec4(0.0, 1.0, 1.0, 0.0) : vec4(1.0, 0.0, 0.0, 1.0); // (with now and before exchanged, the rings go home)
      #define AT(q) dot(texture2D(tP, q).xy, m.xy)
      vec2 c = texture2D(tP, u).xy; c = vec2(dot(c, m.xy), dot(c, m.zw));
      float n = AT(u + e.xy) + AT(u - e.xy) + AT(u + e.yx) + AT(u - e.yx);
      float h = c.x + (c.x - c.y) * 0.992 + (n * 0.25 - c.x) * 0.55;
      vec2 o = abs(vUv - 0.5); h *= 0.996 * (1.0 - smoothstep(0.42, 0.5, max(o.x, o.y)) * 0.12);
      for (int i = 0; i < 6; i++) { vec2 d = vUv - uDrop[i].xy; h += uDrop[i].z * exp(-dot(d, d) / uDrop[i].w); }
      gl_FragColor = vec4(clamp(h, -1.0, 1.0), c.x, 0.0, 1.0);
    }`);
  const last = new THREE.Vector2(.5, .5), soft = new THREE.Vector2(.5, .5); // (the breath arrives a little after the pointer)
  let acc = 0, back = false;
  for (const t of [a, b, wa, wb]) { renderer.setRenderTarget(t); renderer.setClearColor(0, 1); renderer.clear(); }
  renderer.setRenderTarget(null);
  return {
    get field() { return a.texture; },
    get waves() { return wa.texture; },
    center, side: SIDE,
    /** A ring from a place on the sea: how high, how wide (m). */
    drop(x: number, z: number, height: number, width = .35) { if (pending.length < 24) pending.push(new THREE.Vector4(x, z, height, width)); },
    /** `at`: the pointer, 0..1 from the lower left; `hold`: pressing; `burst`: just let go. */
    update(dt: number, at: THREE.Vector2, aspect: number, hold: number, burst: number, focus: THREE.Vector3, rate = 1) {
      const f = field.uniforms; soft.lerp(at, 1 - Math.exp(-dt * 5.5));
      f.tP.value = a.texture; f.uA.value.copy(last); f.uB.value.copy(soft); f.uDt.value = dt; f.uAspect.value = aspect; f.uHold.value = hold; f.uBurst.value = burst;
      run(field, b); [a, b] = [b, a]; last.copy(soft);
      // the square of water follows by whole cells, so the rings stay where they are
      acc = Math.min(acc + dt * Math.min(Math.abs(rate), 1), 1 / 20);
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const cell = SIDE / 256, cx = Math.round(focus.x / cell) * cell, cz = Math.round(focus.z / cell) * cell;
        const w = wave.uniforms, turned = rate < 0 !== back; back = rate < 0; w.uBack.value = turned ? 1 : 0;
        w.tP.value = wa.texture; w.uShift.value.set((cx - center.x) / SIDE, (cz - center.y) / SIDE);
        center.set(cx, cz);
        const now = pending.splice(0, 6);
        drops.forEach((d, i) => { const q = now[i]; if (q) d.set((q.x - cx) / SIDE + .5, (q.y - cz) / SIDE + .5, q.z, (q.w / SIDE) ** 2); else d.set(0, 0, 0, 1); });
        run(wave, wb); [wa, wb] = [wb, wa];
      }
    },
  };
}
export type Hand = ReturnType<typeof createHand>;
