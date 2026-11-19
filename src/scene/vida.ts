import * as THREE from 'three';
import { C, Q, R, buffers, gauss, glow, mix3, near, points, put, randDir, std, type Piece, type V3 } from './shared';

const RAD = Math.PI / 180;
/** A direction on the globe: y to the north pole, longitude 0 on +x (as in Vida's own globe). */
const geo = (lat: number, lon: number) => {
  const a = lat * RAD, o = lon * RAD;
  return new THREE.Vector3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o));
};

/**
 * Where people are at night: [lat, lon, weight], from Vida's study of the Earth (estudios/tierra.ts).
 * Real cities; the weight is how much light the region gives off in the night images, by eye.
 */
const CITIES: [number, number, number][] = [
  [40.7, -74, 3], [42.4, -71.1, 1], [38.9, -77, 1.5], [41.9, -87.6, 2], [43.7, -79.4, 1.2], [45.5, -73.6, 0.8], [33.7, -84.4, 1.2],
  [25.8, -80.2, 1.2], [29.8, -95.4, 1.5], [32.8, -96.8, 1.5], [39.7, -105, 0.8], [33.4, -112, 1], [34, -118.2, 2.5], [37.8, -122.4, 1.5],
  [47.6, -122.3, 1], [19.4, -99.1, 2.5], [20.7, -103.3, 0.8], [25.7, -100.3, 0.8], [39.1, -84.5, 0.8], [36.2, -86.8, 0.7], [44.9, -93.2, 0.7],
  [-23.5, -46.6, 2.5], [-22.9, -43.2, 1.8], [-34.6, -58.4, 2], [-12, -77, 1.3], [4.7, -74.1, 1.3], [10.5, -66.9, 0.8], [-19.9, -43.9, 0.8],
  [-8, -34.9, 0.7], [-30, -51.2, 0.6], [-15.8, -47.9, 0.6], [-0.2, -78.5, 0.5], [-31.4, -64.2, 0.6], [-32.9, -68.8, 0.4], [-36.8, -73, 0.4],
  [-33.05, -71.6, 0.5], [6.2, -75.6, 0.6], [-25.3, -57.6, 0.4], [-34.9, -56.2, 0.5],
  [51.5, -0.1, 2.2], [48.9, 2.35, 2.2], [40.4, -3.7, 1.3], [41.4, 2.2, 0.9], [38.7, -9.1, 0.6], [51.4, 7, 2], [52.4, 4.9, 1.2], [50.8, 4.4, 1],
  [52.5, 13.4, 1.1], [48.1, 11.6, 0.8], [45.5, 9.2, 1.5], [41.9, 12.5, 1], [40.9, 14.3, 0.7], [48.2, 16.4, 0.7], [52.2, 21, 0.8], [55.8, 37.6, 2.2],
  [59.9, 30.3, 0.9], [50.4, 30.5, 0.8], [41, 29, 1.8], [38, 23.7, 0.7], [47.5, 19, 0.6], [59.3, 18, 0.5], [53.5, -2.2, 1], [50.1, 8.7, 0.8],
  [44.4, 26.1, 0.6], [43.3, 5.4, 0.6], [37.4, -6, 0.4],
  [30, 31.2, 2], [27, 31.2, 0.6], [25.7, 32.6, 0.4], [35.7, 51.4, 1.3], [24.7, 46.7, 0.9], [25.2, 55.3, 0.9], [33.3, 44.4, 0.7], [32.1, 34.8, 0.8],
  [6.5, 3.4, 1.3], [-4.3, 15.3, 0.6], [-26.2, 28, 1.2], [-1.3, 36.8, 0.5], [33.6, -7.6, 0.6], [36.8, 3, 0.5], [9, 38.7, 0.5], [-33.9, 18.4, 0.5],
  [36.8, 10.2, 0.4], [21.5, 39.2, 0.6], [5.6, -0.2, 0.4],
  [28.6, 77.2, 2.5], [19, 72.8, 2], [22.6, 88.4, 1.8], [23.8, 90.4, 1.5], [13, 77.6, 1.3], [13.1, 80.3, 1.2], [17.4, 78.5, 1.1], [24.9, 67, 1.3],
  [31.5, 74.3, 1.2], [23, 72.6, 0.8], [26.8, 80.9, 0.9], [25.6, 85.1, 0.8], [18.5, 73.9, 0.8], [26.9, 75.8, 0.6],
  [39.9, 116.4, 2.3], [39.1, 117.2, 1], [31.2, 121.5, 2.6], [22.8, 113.8, 2.8], [30.7, 104.1, 1.3], [29.6, 106.5, 1.1], [30.6, 114.3, 1.2],
  [34.3, 108.9, 0.9], [41.8, 123.4, 0.9], [36.7, 117, 0.9], [32.1, 118.8, 1.1], [30.3, 120.2, 1], [34.7, 113.6, 0.9], [26.1, 119.3, 0.6],
  [37.6, 127, 2.3], [35.2, 129, 0.8], [35.7, 139.7, 3], [34.7, 135.5, 2], [35.2, 136.9, 1], [33.6, 130.4, 0.7], [43.1, 141.3, 0.4], [25, 121.5, 1.3],
  [14.6, 121, 1.5], [13.8, 100.5, 1.5], [10.8, 106.7, 1.1], [21, 105.8, 0.9], [-6.2, 106.8, 2], [-7.3, 112.7, 0.9], [3.1, 101.7, 1], [1.35, 103.8, 0.9],
  [16.8, 96.2, 0.4], [-7, 110.4, 0.6],
  [-33.9, 151.2, 1.1], [-37.8, 145, 1], [-27.5, 153, 0.6], [-32, 115.9, 0.5], [-36.8, 174.8, 0.4], [-34.9, 138.6, 0.4],
];

/**
 * 07 · Vida (coming): the Earth at night, its people as lights, and the thin layer of air as a ring of
 * morning. One point is you, and it beats; each heartbeat runs out across the lights.
 */
export function vida(scene: THREE.Scene, center: THREE.Vector3, stop: number, map: number): Piece {
  const holder = new THREE.Group(), group = new THREE.Group();
  holder.position.copy(center);
  holder.add(group);
  scene.add(holder);

  const RE = 5.6, N = (n: number) => Math.round(n * Q);
  const HERE = geo(-33.45, -70.67);
  group.quaternion.setFromUnitVectors(HERE, new THREE.Vector3(.95, .25, .05).normalize()); // you, in Santiago, face the way the camera arrives
  const form = { value: .8 }, uHere = { value: HERE };

  // the night side hides what is behind it
  group.add(new THREE.Mesh(new THREE.SphereGeometry(RE * .992, 64, 48), new THREE.MeshBasicMaterial({ color: 0x030406 })));

  // the dark planet, barely there, so its round shape reads
  const body = buffers(N(5000));
  for (let i = 0; i < body.size.length; i++) put(body, i, randDir().map(v => v * RE), [.06, .1, .2], .055);
  group.add(points(std(body), `void main(){ emit(position, aSize, aColor, 0.8); }`));

  // the lights: a tight cluster at each city, a wide faint halo of towns around it, and a few white, quiet ones (the machines)
  const lights: { p: number[]; c: V3; s: number }[] = [];
  const v = new THREE.Vector3();
  const orange: V3 = [1, .6, .28], white: V3 = [1, .88, .7], machine: V3 = [.8, .9, 1];
  for (const [lat, lon, w] of CITIES) {
    const sig = .3 + .22 * w;
    for (let layer = 0; layer < 2; layer++) {
      const n = Math.round(w * (layer ? 55 : 40) * Q), spread = layer ? sig * 4.5 : sig;
      for (let k = 0; k < n; k++) {
        const la = lat + gauss() * spread, lo = lon + gauss() * spread / Math.max(.2, Math.cos(la * RAD));
        v.copy(geo(la, lo)).multiplyScalar(RE);
        const lum = layer ? .25 + .35 * R() * R() : .6 + .9 * R() * R();
        lights.push({ p: v.toArray(), c: (R() < .7 ? orange : white).map(x => x * lum) as V3, s: layer ? .045 : .06 });
      }
    }
    if (w > 1.4) { v.copy(geo(lat + (R() - .5) * sig, lon + (R() - .5) * sig)).multiplyScalar(RE * 1.004); lights.push({ p: v.toArray(), c: machine, s: .13 }); }
  }
  const lb = buffers(lights.length);
  lights.forEach((o, i) => put(lb, i, o.p, o.c, o.s));
  group.add(points(std(lb), `
    uniform vec3 uHere; uniform float uForm;
    void main(){
      // each heartbeat leaves you and runs out over the planet
      float beat = fract(uTime / 1.15);
      float ang = acos(clamp(dot(normalize(position), uHere), -1.0, 1.0));
      float wave = exp(-pow((ang - beat * 2.6) / 0.1, 2.0)) * (1.0 - beat);
      float tw = 0.85 + 0.15 * sin(uTime * (0.6 + aSeed) + aSeed * 50.0);
      emit(position, aSize * (1.0 + 0.8 * wave), mix(aColor, vec3(1.0, 0.85, 0.75), wave * 0.5), (0.55 + 0.25 * uForm) * tw * (1.0 + 1.2 * wave));
    }`, { uHere, uForm: form }));

  // the air: a shell a little above the ground, lit as at dawn on one side (in Vida's colour)
  const air = buffers(N(9000));
  for (let i = 0; i < air.size.length; i++) {
    const d = randDir(), r = RE * (1.012 + .03 * R() * R());
    put(air, i, d.map(x => x * r), mix3(C.vid, C.warm, R() * .5), .05);
  }
  group.add(points(std(air), `
    uniform vec3 uSun;
    void main(){
      float lit = smoothstep(-0.35, 0.8, dot(normalize(position), uSun));
      emit(position, aSize, aColor, 0.04 + 0.22 * lit);
    }`, { uSun: { value: new THREE.Vector3(.9, .25, -.4).normalize() } }));
  group.add(glow(0xffc4a3, 19, .08));

  // you: one point that beats (lub-dub)
  const you = glow(0x73ffd9, .8, .9), ring = glow(0x73ffd9, 1.8, .25);
  you.position.copy(HERE).multiplyScalar(RE * 1.01); ring.position.copy(you.position);
  group.add(you, ring);

  return {
    center, group,
    update(t, p) {
      form.value = Math.max(near(p, stop), near(p, map));
      const ph = (t / 1.15) % 1;
      const beat = Math.exp(-(((ph - .06) / .035) ** 2)) + .6 * Math.exp(-(((ph - .22) / .045) ** 2));
      you.scale.setScalar(1 + .9 * beat);
      (ring.material as THREE.SpriteMaterial).opacity = .15 + .35 * beat;
      holder.rotation.y = Math.sin(t * .04) * .3;
    },
  };
}
