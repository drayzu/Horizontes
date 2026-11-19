import * as THREE from 'three';
import { C, Q, R, buffers, gauss, glow, mix3, near, points, put, randDir, std, type Piece, type V3 } from './shared';

/** 05 · Mente: a brain drawn as its neurons, with impulses running along the connections between them. */
export function mente(scene: THREE.Scene, center: THREE.Vector3, stop: number, map: number): Piece {
  const group = new THREE.Group();
  group.position.copy(center);
  group.rotation.set(.18, -.5, .06);
  scene.add(group);

  const gold = C.men, pale: V3 = mix3(C.men, C.white, .55), machine: V3 = mix3(C.blue, C.white, .5);
  // two hemispheres, a little apart; x across, y up, z from the back of the head to the front
  const HX = 2.9, A: V3 = [2.75, 4.6, 6.6];
  const shell = (side: number, depth: number): number[] => { // a point in the cortex, `depth` of the way in
    for (;;) {
      const d = randDir(), r = 1 - depth;
      const p = [side * HX + d[0] * A[0] * r, -.3 + d[1] * A[1] * r, d[2] * A[2] * r];
      if (p[0] * side < .35) continue;        // keep the gap between the halves
      if (p[1] < -3 && Math.abs(p[2]) < 3.6) continue; // a flatter underside
      return p;
    }
  };

  // the cortex: folds suggested by thin bands of brighter points across the surface
  const N = (n: number) => Math.round(n * Q);
  const cortex = buffers(N(8000));
  for (let i = 0; i < cortex.size.length; i++) {
    const side = R() < .5 ? -1 : 1, p = shell(side, R() * .05);
    const fold = Math.sin(p[2] * 1.65 + Math.sin(p[1] * 1.2 + side) * 1.6) * Math.sin(p[1] * 1.5 + p[2] * .45);
    const lit = fold > .45 ? 1 : .3;
    put(cortex, i, p, mix3(gold, C.amber, R() * .4).map(v => v * lit * .45) as V3, .04 + .02 * lit);
  }
  group.add(points(std(cortex), `
    void main(){
      float tw = 0.8 + 0.2 * sin(uTime * 0.8 + aSeed * 40.0);
      emit(position, aSize, aColor, 0.4 * tw);
    }`));

  // neurons, more of them near the surface, and their connections to the nearest few
  const somas: { p: THREE.Vector3; c: V3 }[] = [];
  for (let i = 0; i < N(620); i++) {
    const side = R() < .5 ? -1 : 1, p = shell(side, Math.min(Math.abs(gauss()) * .2, .7));
    const c = side > 0 && p[0] > HX + .6 && R() < .5 ? machine : R() < .3 ? pale : gold; // a few, on one side, already pale blue: the minds we make
    somas.push({ p: new THREE.Vector3(...p), c });
  }
  const pts: { p: number[]; c: V3; s: number; arc: number; ph: number; soma: number }[] = [];
  const seen = new Set<string>();
  somas.forEach((a, i) => {
    const near3 = somas.map((b, j) => ({ j, d: a.p.distanceToSquared(b.p) })).filter(o => o.j !== i && o.d < 6.5).sort((x, y) => x.d - y.d).slice(0, 3);
    pts.push({ p: a.p.toArray(), c: a.c, s: .17, arc: 0, ph: R(), soma: 1 });
    for (const { j } of near3) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const b = somas[j], len = a.p.distanceTo(b.p), n = Math.max(4, Math.round(len * 12 * Q + 4));
      const bend = new THREE.Vector3(...randDir()).multiplyScalar(len * .18), ph = R();
      const c = mix3(a.c, b.c, .5).map(v => v * .7) as V3;
      for (let k = 1; k < n; k++) {
        const u = k / n, w = 4 * u * (1 - u);
        pts.push({ p: [a.p.x + (b.p.x - a.p.x) * u + bend.x * w, a.p.y + (b.p.y - a.p.y) * u + bend.y * w, a.p.z + (b.p.z - a.p.z) * u + bend.z * w], c, s: .05, arc: u * len, ph, soma: 0 });
      }
    }
  });
  const b = buffers(pts.length), arc = new Float32Array(pts.length), ph = new Float32Array(pts.length), soma = new Float32Array(pts.length);
  pts.forEach((o, i) => { put(b, i, o.p, o.c, o.s); arc[i] = o.arc; ph[i] = o.ph; soma[i] = o.soma; });
  const form = { value: .8 };
  group.add(points({ ...std(b), aArc: [arc, 1], aPh: [ph, 1], aSoma: [soma, 1] }, `
    attribute float aArc; attribute float aPh; attribute float aSoma; uniform float uForm;
    void main(){
      // each connection fires now and then: one impulse runs along it
      float t = uTime * 0.22 + aPh * 7.0;
      float head = fract(t) * 5.0; // passes along the connection early in each cycle, then rests
      float pulse = (1.0 - aSoma) * exp(-pow((aArc - head) / 0.16, 2.0)) * step(fract(floor(t) * 0.618 + aPh), 0.55);
      // and each neuron flickers when it fires
      float fire = aSoma * pow(max(sin(uTime * (0.5 + aPh) + aPh * 30.0), 0.0), 18.0);
      vec3 c = mix(aColor, vec3(1.0, 0.97, 0.9), pulse * 0.6);
      emit(position, aSize * (1.0 + 1.6 * pulse + 1.2 * fire), c, (0.32 + 0.2 * uForm) * (1.0 + 2.2 * pulse + 1.5 * fire));
    }`, { uForm: form }));
  group.add(glow(0xffd180, 24, .05));

  return {
    center, group,
    update(t, p) {
      form.value = Math.max(near(p, stop), near(p, map));
      group.rotation.y = .5 + Math.sin(t * .05) * .3; // three quarters: long, with both halves showing
    },
  };
}
