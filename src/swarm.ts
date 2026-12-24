import * as THREE from 'three';
import { COMMON } from './glsl';

/**
 * The swarm: one cloud of points that is everything the site shows. Nothing is ever cut: the same
 * points go from one piece to the next (the engine of Vida, made for this sea).
 *
 * A form is a GLSL function `void NAME(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s,
 * out float a)`: from a point's four random numbers, where it is, its colour (linear, may pass 1),
 * its radius (world units) and how much of it there is. Forms keep no memory, so the journey can be
 * scrolled both ways. One program per pair of neighbours, compiled at the start.
 */
export interface Form {
  name: string;
  glsl: string | string[];
  uniforms?: Record<string, THREE.IUniform>;
}

export type Swarm = ReturnType<typeof createSwarm>;
export type Leg = ReturnType<Swarm['leg']>;

export function createSwarm(count: number) {
  // Plain chance, always the same: an even sequence would leave combs wherever a form cuts it.
  const H = new Float32Array(count * 3), W = new Float32Array(count);
  let e = 0x9e3779b9;
  const next = () => { e ^= e << 13; e ^= e >>> 17; e ^= e << 5; return (e >>> 0) / 4294967296; };
  for (let i = 0; i < count; i++) { H[i * 3] = next(); H[i * 3 + 1] = next(); H[i * 3 + 2] = next(); W[i] = next(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(H, 3));
  geo.setAttribute('aW', new THREE.BufferAttribute(W, 1));

  /** Shared by every program. */
  const u = {
    uT: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uFocal: { value: 900 },
    uGain: { value: 1 },
    uPx: { value: 1 },
    uAspect: { value: 1.7 },
    /** 1 while drawing what the water reflects: the same world, upside down. */
    uMirror: { value: 0 },
    /** 1 with the camera under the water. */
    uUnder: { value: 0 },
    /** What the hand has stirred, on the screen. */
    tField: { value: null as THREE.Texture | null },
    uGaze: { value: new THREE.Vector4() },
  } satisfies Record<string, THREE.IUniform>;

  const group = new THREE.Group();

  /** Every cloud drawn, each with the stretch of the points that is its own. */
  const parts: { geo: THREE.BufferGeometry; from: number; n: number }[] = [];
  /** How many of the points are drawn, 0 … 1. */
  const range = (k: number) => { for (const g of parts) g.geo.setDrawRange(g.from, Math.floor(g.n * k)); };

  /** From one form to the next. With several, the points are shared out among them, a small program for each. */
  function leg(A: Form, Bs: Form[]) {
    const own = {
      uW: { value: 0 },
      uQA: { value: new THREE.Vector4() },
      uQB: { value: new THREE.Vector4() },
      uOA: { value: new THREE.Vector3() },
      uOB: { value: new THREE.Vector3() },
      uGA: { value: 1 },
      uGB: { value: 1 },
      uPull: { value: 0 },
      uPullTo: { value: new THREE.Vector3() },
    };
    const mine: typeof parts = [];
    const points = new THREE.Group(), each = Math.floor(count / Bs.length);
    points.visible = false; group.add(points);
    Bs.forEach((B, k) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...u, ...own, ...(A.uniforms ?? {}), ...(B.uniforms ?? {}) },
      vertexShader: /* glsl */ `
        precision highp int;
        attribute float aW;
        uniform float uT, uFocal, uGain, uPx, uAspect, uMirror, uUnder, uW, uGA, uGB, uPull;
        uniform vec3 uCam, uOA, uOB, uPullTo;
        uniform vec4 uQA, uQB, uGaze;
        uniform sampler2D tField;
        /** The camera in the frame of the form being drawn. */
        vec3 Cam;
        varying vec3 vC;
        ${COMMON}
        ${[...new Set([A.glsl, B.glsl].flat())].join('\n')}
        void main() {
          vec4 h = vec4(position, aW);
          int id = gl_VertexID;
          vec3 p = vec3(0.0), c = vec3(0.0), pA = p, cA = c, pB = p, cB = c;
          float s = 0.0, a = 0.0, sA = 0.0, aA = 0.0, sB = 0.0, aB = 0.0;
          if (uW < 1.0) { Cam = uCam - uOA; ${A.name}(h, id, uQA, pA, cA, sA, aA); pA += uOA; aA *= uGA; }
          if (uW > 0.0) { Cam = uCam - uOB; ${B.name}(h, id, uQB, pB, cB, sB, aB); pB += uOB; aB *= uGB; }
          if (uW <= 0.0) { p = pA; c = cA; s = sA; a = aA; }
          else if (uW >= 1.0) { p = pB; c = cB; s = sB; a = aB; }
          else {
            // Each point leaves in its own time and by its own way: a cloud of dust crossing the sea, never a rope.
            float r = fract(h.x * 7.31 + h.w * 3.17 + h.z);
            float w = clamp(uW * 1.9 - r * 0.9, 0.0, 1.0);
            w = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
            float v = 4.0 * w * (1.0 - w);
            vec3 z = vec3(fract(h.y * 13.7 + h.x), fract(h.z * 17.3 + h.w), fract(h.w * 11.9 + h.y)) - 0.5;
            p = mix(pA, pB, w) + (z * vec3(13.0, 6.0, 9.0) + flow(mix(pA, pB, 0.5) * 0.35 + vec3(uT * 0.1, r, w)) * 0.9) * v;
            // What skims the sea stays over it.
            float low = min(pA.y, pB.y);
            if (low > -0.05) p.y = abs(p.y - 0.03) + 0.03;
            c = mix(cA, cB, w);
            // On the way it burns brighter: a flock of light over the water.
            float some = min(1.0, (aA + aB) * 20.0), few = pow(fract(h.y * 91.7 + h.z), 6.0);
            a = mix(aA, aB, w) * (1.0 - 0.65 * v) + v * some * (0.045 + 0.9 * few) * exp(-distance(p, uCam) * 0.075) * 1.5;
            s = mix(sA, sB, w) * (1.0 + 1.1 * v * few);
          }
          // Going in: everything falls into one light.
          if (uPull > 0.0) {
            // (first it comes apart, wide, each point in its own time: what falls is dust, never a body)
            float w = clamp(uPull * 2.1 - 1.1 * fract(h.x * 5.3 + h.z * 91.0 + h.w * 17.0), 0.0, 1.0), v = 4.0 * w * (1.0 - w); w = w * w * (3.0 - 2.0 * w);
            vec3 z = vec3(fract(h.y * 23.7 + h.x), fract(h.z * 27.3 + h.w), fract(h.w * 31.9 + h.y)) + vec3(fract(h.x * 41.0 + h.w), fract(h.y * 37.0 + h.z), fract(h.z * 43.0 + h.x)) - 1.0;
            p = mix(p, uPullTo, w) + (z * vec3(5.5, 3.6, 4.0) + flow(z * 3.0 + uT * 0.2) * 0.4) * v;
            c = mix(c, YOU, w * w); a *= (1.0 - ss(0.86, 1.0, w)) * (1.0 - 0.55 * v);
          }
          // The surface hides what is on its other side.
          float side = mix(ss(-0.03, 0.02, p.y), 1.0 - 0.9 * ss(-0.02, 0.4, p.y), uUnder);
          a *= side;
          if (uMirror > 0.5) p.y = -p.y;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float z = -mv.z;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 0.0; vC = vec3(0.0);
          if (a <= 0.0 || z < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          // The same light over whatever it covers: smaller than a pixel, it dims instead of flickering.
          float r = s * uFocal / z, R = clamp(r, 0.62 * uPx, 26.0 * uPx);
          a *= min(1.0, (r * r) / (R * R)) * smoothstep(0.05, 1.2, z);
          gl_PointSize = 2.0 * R + 1.0;
          float hot = 0.0;
          if (uMirror < 0.5) {
            vec3 f = texture2D(tField, gl_Position.xy / gl_Position.w * 0.5 + 0.5).xyz;
            // Like dust: most hardly leave their place, a few go far, and they turn as they drift.
            float light = fract(h.w * 53.0), far = length(f.xy); vec2 go = f.xy * rot((fract(h.z * 71.0) - 0.5) * 2.4 * ss(0.0, 0.12, far));
            gl_Position.xy += go * vec2(1.0 / uAspect, 1.0) * gl_Position.w * (0.16 + 1.5 * light * light * light);
            hot = f.z;
          }
          vC = c * a * uGain * (1.0 + hot * 0.9);
          if (max(vC.r, max(vC.g, vC.b)) < 0.00002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float d = dot(q, q);
          if (d > 1.0) discard;
          gl_FragColor = vec4(vC * exp(-d * 3.6) * (1.0 - d) * 1.9, 1.0);
        }`,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const own1 = new THREE.BufferGeometry(); for (const n of ['position', 'aW']) own1.setAttribute(n, geo.getAttribute(n));
    mine.push({ geo: own1, from: k * each, n: each }); parts.push(mine[k]);
    const cloud = new THREE.Points(own1, mat); cloud.frustumCulled = false; points.add(cloud);
    });
    return { points, u: own, /** How many of its points are drawn, 0 … 1. */ range: (k: number) => { for (const g of mine) g.geo.setDrawRange(g.from, Math.floor(g.n * k)); } };
  }
  return { group, range, u, leg, count };
}

/** A few soft lights: you, a star, the other one. Drawn over the swarm, and in the water too. */
export interface Light { p: THREE.Vector3; r: number; c: [number, number, number] }
export function createLights(max = 6) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  g.setAttribute('aP', P); g.setAttribute('aC', C); g.instanceCount = 0;
  const u = { uAspect: { value: 1.7 }, uMin: { value: .004 }, uMirror: { value: 0 }, uUnder: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `attribute vec4 aP; attribute vec3 aC; uniform float uAspect, uMin, uMirror, uUnder; varying vec2 q; varying vec3 vC;
      void main() { q = position.xy; vec3 p = aP.xyz; vC = aC * (p.y < 0.0 ? uUnder : 1.0); if (uMirror > 0.5) p.y = -p.y;
        vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.0); float r = max(aP.w * projectionMatrix[1][1] / max(c.w, 0.01), uMin) * 9.0;
        gl_Position = c.w < 0.05 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(c.xy / c.w + position.xy * r * vec2(1.0 / uAspect, 1.0), 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 q; varying vec3 vC;
      void main() { float d = length(q) * 9.0; if (d > 9.0) discard; float core = 1.0 - smoothstep(0.55, 1.0, d);
        gl_FragColor = vec4(mix(vC, vec3(dot(vC, vec3(0.4))), core * 0.45) * (core * 1.3 + 0.17 / (0.35 + d * d) * smoothstep(9.0, 2.5, d)), 1.0); }`,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  return {
    mesh, u,
    set(l: Light[]) {
      l.slice(0, max).forEach((x, i) => { P.setXYZW(i, x.p.x, x.p.y, x.p.z, x.r); C.setXYZ(i, ...x.c); });
      P.needsUpdate = C.needsUpdate = true; g.instanceCount = Math.min(l.length, max);
    },
  };
}
