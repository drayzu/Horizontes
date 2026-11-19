import * as THREE from 'three';
import { C, Q, R, TAU, buffers, glow, mix3, near, points, put, std, type Piece, type V3 } from './shared';

/**
 * 06 · Abismo: a column of sea, from the surface to the floor. The light and its red go first, marine snow
 * falls through the dark, and at the bottom there is living light and one light that is another person.
 * A slow light climbs back to the surface. (No body, no fall: the drawing is the water, as in the piece.)
 */
export function abismo(scene: THREE.Scene, center: THREE.Vector3, stop: number, map: number): Piece {
  const group = new THREE.Group();
  group.position.copy(center);
  group.rotation.set(.05, 0, .03);
  scene.add(group);

  const TOP = 9, H = 18, BOTTOM = TOP - H;
  const radius = (y: number) => 4.1 + .9 * (TOP - y) / H; // a little wider as it goes down
  const disc = (r: number) => { const a = R() * TAU, k = r * Math.sqrt(R()); return [Math.cos(a) * k, Math.sin(a) * k]; };
  const N = (n: number) => Math.round(n * Q);
  const form = { value: .8 };

  // the surface, seen from below: a pale, moving skin of light
  {
    const b = buffers(N(2600));
    for (let i = 0; i < b.size.length; i++) {
      const [x, z] = disc(radius(TOP));
      put(b, i, [x, TOP, z], mix3(C.white, [.6, .85, 1], R() * .7), .05 + R() * .04);
    }
    group.add(points(std(b), `
      void main(){
        vec3 p = position;
        p.y += 0.14 * sin(p.x * 1.1 + uTime * 0.7) * cos(p.z * 0.9 - uTime * 0.5);
        float glint = 0.5 + 0.5 * sin(p.x * 2.3 - p.z * 1.7 + uTime * 1.3 + aSeed * 3.0);
        emit(p, aSize, aColor, 0.18 + 0.32 * glint * glint);
      }`));
  }

  // shafts of light from the surface, gone within the first third
  {
    const shafts = 14, per = N(150), b = buffers(shafts * per), off = new Float32Array(shafts * per * 3);
    for (let s = 0; s < shafts; s++) {
      const [x, z] = disc(radius(TOP) * .85), dx = (R() - .5) * .6, dz = (R() - .5) * .6;
      for (let i = 0; i < per; i++) {
        const u = Math.pow(R(), 1.6), k = s * per + i; // more of them near the top
        put(b, k, [x + dx * u * 6 + (R() - .5) * .18, TOP - u * H * .42, z + dz * u * 6 + (R() - .5) * .18], mix3([.8, .92, 1], C.blue, u), .04);
        off.set([u, s, 0], k * 3);
      }
    }
    group.add(points({ ...std(b), aOff: [off, 3] }, `
      attribute vec3 aOff;
      void main(){
        float sway = 0.5 + 0.5 * sin(uTime * 0.4 + aOff.y * 1.7);
        emit(position, aSize, aColor, (1.0 - aOff.x) * (1.0 - aOff.x) * 0.38 * (0.4 + 0.6 * sway));
      }`));
  }

  // marine snow: it falls the whole way down, and its colour is the colour of the depth it is at
  {
    const b = buffers(N(9000));
    for (let i = 0; i < b.size.length; i++) {
      const y = BOTTOM + R() * H, [x, z] = disc(radius(y));
      put(b, i, [x, y, z], C.white, .035 + R() * .045);
    }
    group.add(points(std(b), `
      uniform float uForm;
      void main(){
        float y = ${TOP.toFixed(1)} - mod(${TOP.toFixed(1)} - position.y + uTime * (0.1 + 0.12 * aSeed), ${H.toFixed(1)});
        float d = (${TOP.toFixed(1)} - y) / ${H.toFixed(1)};           // 0 at the surface, 1 at the floor
        vec3 c = mix(vec3(1.0, 0.82, 0.72), vec3(0.6, 0.85, 1.0), smoothstep(0.0, 0.12, d)); // the red goes first
        c = mix(c, vec3(0.22, 0.42, 0.95), smoothstep(0.12, 0.6, d));
        float a = (1.0 - 0.7 * smoothstep(0.05, 0.8, d)) * smoothstep(0.0, 0.03, d) * (1.0 - smoothstep(0.96, 1.0, d));
        vec3 p = vec3(position.x + 0.15 * sin(uTime * 0.3 + aSeed * 40.0), y, position.z + 0.15 * cos(uTime * 0.25 + aSeed * 30.0));
        emit(p, aSize, c, a * (0.35 + 0.25 * uForm));
      }`, { uForm: form }));
  }

  // the floor: light made by living things, each blinking on its own
  {
    const b = buffers(N(900)), bio: V3[] = [[.3, 1, .85], [.35, .6, 1], [.55, .5, 1], [.4, .95, 1]];
    for (let i = 0; i < b.size.length; i++) {
      const y = BOTTOM + Math.pow(R(), 2.2) * H * .38, [x, z] = disc(radius(y) * .95);
      put(b, i, [x, y, z], bio[Math.floor(R() * bio.length)], .07 + R() * .07);
    }
    group.add(points(std(b), `
      void main(){
        float blink = pow(max(sin(uTime * (0.3 + aSeed * 0.9) + aSeed * 80.0), 0.0), 26.0);
        vec3 p = position + vec3(sin(uTime * 0.2 + aSeed * 9.0), sin(uTime * 0.17 + aSeed * 13.0) * 0.6, cos(uTime * 0.23 + aSeed * 7.0)) * 0.25;
        emit(p, aSize * (1.0 + blink), aColor, 0.05 + 1.5 * blink);
      }`));
  }

  // one light that is another person, near the floor
  const there = new THREE.Vector3(1.3, BOTTOM + 1.4, .7);
  const halo = glow(0xff6f91, 4.2, .5), core = glow(0xffd6e0, 1.1, .9);
  halo.position.copy(there); core.position.copy(there);
  group.add(halo, core);

  // and a light that climbs back up, slowly, to the surface
  {
    const m = 26, b = buffers(m), idx = new Float32Array(m);
    for (let i = 0; i < m; i++) { put(b, i, [0, 0, 0], mix3(C.warm, C.abi, i / m), i === 0 ? .3 : .12); idx[i] = i; }
    group.add(points({ ...std(b), aIdx: [idx, 1] }, `
      attribute float aIdx; uniform vec3 uFrom;
      void main(){
        float k = fract(uTime / 22.0);
        float y = uFrom.y + (${TOP.toFixed(1)} - uFrom.y) * k - aIdx * 0.05;
        float h = clamp((y - uFrom.y) / (${TOP.toFixed(1)} - uFrom.y), 0.0, 1.0);
        vec3 p = vec3(uFrom.x * (1.0 - h) + 0.35 * sin(y * 0.9), y, uFrom.z * (1.0 - h) + 0.35 * cos(y * 0.7));
        float a = pow(1.0 - aIdx / 26.0, 2.0) * step(uFrom.y, y) * (1.0 - smoothstep(0.92, 1.0, k)) * smoothstep(0.0, 0.04, k);
        vec3 c = mix(aColor, vec3(1.0, 0.93, 0.82), h); // it warms toward the dawn
        emit(p, aSize, c, a * 0.9);
      }`, { uFrom: { value: there } }));
  }

  return {
    center, group,
    update(t, p) {
      form.value = Math.max(near(p, stop), near(p, map));
      const breath = .5 + .5 * Math.sin(t * .55);
      (halo.material as THREE.SpriteMaterial).opacity = .35 + .25 * breath;
      halo.scale.setScalar(3.8 + .8 * breath);
      group.rotation.y = t * .02;
    },
  };
}
