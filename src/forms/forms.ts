import * as THREE from 'three';
import type { Form } from '../swarm';

/** What the light turns into: the name of the series, one image for each piece, and the seven at once. */

const uLetters = { value: null as THREE.Texture | null };
const uEarth = { value: null as THREE.Texture | null };
const uHeartP = { value: null as THREE.Texture | null }, uHeartN = { value: null as THREE.Texture | null };
const uSpots = { value: Array.from({ length: 7 }, () => new THREE.Vector4()) };
const uPair = { value: [new THREE.Vector3(), new THREE.Vector3()] };
/** Tiempo's drop: x, how long since it was let go (s; it can run backwards); y, the time of the sea. */
const uSplash = { value: new THREE.Vector2() };
/** What the flower does while it is looked at: x, how closed it is; y, how long since it let its light go (s). */
const uFlower = { value: new THREE.Vector2(0, 99) };
/** And the tree: x, how far it has grown (its forks, 0 … 12); y, how long since its ends let go (s). */
const uTree = { value: new THREE.Vector2(12.6, -1) };
/** Abismo's two lights: how long since each of them called the other (s). */
const uCall = { value: new THREE.Vector2(9, 9) }, uPairAt = { value: new THREE.Vector3() }, uFall = { value: 0 };
export const slots = { uFall, uCall, uPairAt, uFlower, uTree, uSplash, uLetters, uEarth, uHeartP, uHeartN, uSpots, uPair };

/** The side of the letters' and the heart's textures. */
export const LETTERS = 1024, HEART = 768;

/** HORIZONTES, standing on the water. q.x: how far it has arrived (a light, a line, the letters); q.y: half its width. */
export const letters: Form = {
  name: 'letters',
  uniforms: { uLetters },
  glsl: /* glsl */ `
  uniform sampler2D uLetters;
  void letters(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    vec4 L = texelFetch(uLetters, ivec2(id % ${LETTERS}, (id / ${LETTERS}) % ${LETTERS}), 0);
    // A light opens into a line; the letters rise out of the line, from the middle to the ends.
    float open = ss(0.10, 0.46, q.x - 0.05 * h.x), far = abs(L.x);
    float up = ss(0.0, 1.0, (q.x - 0.42 - far * 0.16 - 0.10 * h.y) / 0.34);
    float line = h.w < 0.10 ? 1.0 : 0.0;
    vec3 e = vec3(L.x * q.y, L.y * q.y, 0.0);
    e.xz += (h.xz - 0.5) * vec2(0.0, 0.05);
    float x = line > 0.5 ? (h.x + h.y + h.z - 1.5) * 1.5 * q.y : e.x;
    p = vec3(x * open, line > 0.5 ? 0.0 : e.y * up, e.z);
    p += flow(p * 0.6 + uT * 0.1 + h.xyz) * 0.28 * up * (1.0 - up) * 4.0 * (1.0 - line);
    p += (h.xyz - 0.5) * 0.10 * (1.0 - open);
    p.y = max(p.y, 0.0) + 0.012;
    // Now and then a gleam runs along the name.
    float g = fract(uT * 0.055) * 5.0 - 1.4, k = exp(-pow((L.x - g - L.y * 0.5) * 5.5, 2.0));
    c = mix(vec3(1.0, 0.93, 0.82), YOU, (1.0 - open) * 0.9);
    c *= mix(1.0, 0.80 + 1.1 * k, up);
    s = q.y * 0.0010; a = line > 0.5 ? 0.55 * (0.10 + 0.90 * (1.0 - ss(0.5, 0.95, q.x))) * (0.15 + open) : mix(0.16, 0.50, up) * (0.1 + 0.9 * open);
    a *= ss(0.0, 0.12, q.x);
  }`,
};

/**
 * Espacio: everything is made of what came before. A quark, a cell, the Earth, the Sun, a
 * galaxy, the web of galaxies: each one shrinks to a grain of the next, and it never stops.
 */
export const space: Form = {
  name: 'space',
  uniforms: { uEarth },
  glsl: /* glsl */ `
  uniform sampler2D uEarth;
  vec3 node(vec3 i) { return i + 0.5 + (vec3(hv(i + 3.0), hv(i + 57.0), hv(i + 131.0)) - 0.5) * 0.85; }
  void world(int k, vec4 h, int id, out vec3 p, out vec3 c, out float s, out float a) {
    vec3 n = sph(h.xy); s = 0.0085; a = 0.5;
    if (k == 0) {
      float w = h.z * 3.0, j = floor(w), t = uT * 0.9 + j * TAU / 3.0; vec3 o = vec3(cos(t), 0.55 * sin(t * 1.3 + j), sin(t)) * 0.36;
      c = j < 0.5 ? vec3(1.0, 0.20, 0.10) : j < 1.5 ? vec3(0.20, 1.0, 0.36) : vec3(0.22, 0.42, 1.0);
      if (h.w < 0.42) { p = o + n * 0.15 * pow(fract(h.w * 91.0), 0.7); a = 0.9; }
      else if (h.w < 0.55) { p = o * fract(h.w * 157.0) + (h3(uint(id)) - 0.5) * 0.035; c = mix(vec3(1.0, 0.85, 0.65), c, 0.4); a = 0.5; }
      else { p = n * pow(fract(h.w * 77.0), 0.5) * 0.98; c = mix(vec3(1.0, 0.55, 0.32), c, 0.35); a = 0.17; }
    } else if (k == 1) {
      float e = fract(h.w * 37.0), wob = 1.0 + 0.045 * sin(n.x * 3.1 + uT * 0.6) + 0.035 * sin(n.y * 4.3 - uT * 0.5);
      float rim = pow(1.0 - abs(dot(n, nrm(Cam))), 2.4);
      if (e < 0.46) { p = n * wob * (e < 0.23 ? 1.0 : 0.965); c = mix(vec3(1.0, 0.34, 0.16), vec3(1.0, 0.72, 0.48), rim); a = 0.07 + 0.48 * rim; }
      else if (e < 0.70) { float t = n3(n * 5.0 + h.z * 2.0); p = n * 0.40 * (0.82 + 0.18 * t) * (h.z < 0.6 ? 1.0 : pow(h.z, 1.2)) + vec3(0.10, 0.06, 0.0); c = vec3(0.45, 0.80, 1.0) * (0.35 + t); a = 0.20; }
      else { uint g = uint(h.z * 46.0); vec3 o = sph(h2(g + 3u)) * (0.52 + 0.33 * h1(g + 90u)) + flow(vec3(float(g)) + uT * 0.12) * 0.03; float r = 0.035 + 0.065 * h1(g + 7u); p = o + n * r * vec3(1.5, 0.9, 1.0); c = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.80, 0.42), h1(g + 11u)); a = 0.17; }
    } else if (k == 2) {
      p = n; float g = uT * 0.10 + 1.9; vec3 m = n; m.xz *= rot(g);
      vec3 t = texture2D(uEarth, vec2(atan(m.z, -m.x) / TAU + 0.5, asin(clamp(m.y, -1.0, 1.0)) / PI + 0.5)).rgb; t *= t;
      float sea = ss(0.0, 0.035, t.b - t.r), day = ss(-0.15, 0.55, dot(n, nrm(vec3(-0.55, 0.45, 0.65)))), face = dot(n, nrm(Cam));
      c = mix(vec3(0.70, 0.95, 0.42) * (0.35 + t.g * 3.2), vec3(0.07, 0.26, 0.85), sea) * (0.10 + 1.0 * day);
      c += vec3(0.35, 0.65, 1.0) * pow(1.0 - sat(face), 3.0) * 0.8; a = face > 0.0 ? 0.52 : 0.0; if (h.w > 0.97) { p = n * 1.025; c = vec3(0.4, 0.7, 1.0); a = 0.4 * pow(1.0 - abs(face), 4.0); }
    } else if (k == 3) {
      // The Sun: a skin that boils, darker spots, and the light it lets go.
      float face = dot(n, nrm(Cam)), R0 = 0.66;
      if (h.z < 0.66) { vec3 m = n; m.xz *= rot(uT * 0.05); float g = n3(m * 17.0 + vec3(0.0, uT * 0.22, 0.0)), b = n3(m * 4.2 + vec3(uT * 0.06)), spot = ss(0.76, 0.84, n3(m * 6.0 + 21.0)) * ss(0.55, 0.25, abs(m.y));
        p = n * R0 * (1.0 + 0.010 * g); c = fire(0.16 + 0.42 * g + 0.42 * b) * (0.10 + 1.5 * g * g + 0.7 * b * b) * (1.0 - 0.85 * spot); a = face > 0.0 ? 0.36 * (0.12 + 0.88 * pow(face, 0.75)) : 0.0; } // (its edge is darker, as the real one's)
      else { float v = fract(h.w * 61.0 + uT * (0.03 + 0.03 * h.w)), way = n3(n * 3.4 + vec3(0.0, uT * 0.03, 0.0)), reach = 0.12 + 1.15 * pow(way, 2.2); p = n * (R0 + reach * v) + flow(n * 3.0 + uT * 0.05) * 0.05 * v;
        c = fire(0.80 - 0.45 * v) * 1.1; a = 0.34 * ss(0.0, 0.16, v) * (1.0 - v) * (1.0 - v) * (0.25 + 1.6 * way * way); }
    } else if (k == 4) {
      float r = pow(h.x, 0.62), arm = floor(h.z * 2.0) * PI, sp = (h.y + fract(h.w * 13.0) + fract(h.w * 71.0) - 1.5) * (1.25 - 0.55 * r);
      float an = arm + sp + log(r + 0.07) * -3.1 + uT * 0.10; float th = 0.030 + 0.13 * exp(-r * r * 26.0);
      p = vec3(cos(an) * r, (fract(h.w * 311.0) + fract(h.w * 517.0) - 1.0) * th, sin(an) * r);
      if (fract(h.w * 29.0) < 0.16) { p = n * pow(fract(h.w * 911.0), 1.7) * 0.22; p.y *= 0.7; r = 0.0; }
      c = mix(vec3(1.0, 0.80, 0.52), vec3(0.42, 0.58, 1.0), ss(0.05, 0.5, r)); if (fract(h.w * 193.0) > 0.965 && r > 0.2) { c = vec3(1.0, 0.30, 0.48) * 5.0; s *= 1.4; }
      float dust = 0.55 * n3(vec3(p.xz * 6.0, 3.0)) + 0.45 * n3(vec3(p.xz * 17.0, 9.0)); a = (0.010 + 0.052 * ss(0.32, 0.72, dust)) * (r > 0.0 ? 1.0 : 0.8) * (0.55 + 0.45 * ss(0.0, 0.5, r)); p.yz *= rot(0.62); p.xy *= rot(0.20);
    } else {
      // Threads between the knots of a loose grid: where the galaxies are.
      vec3 i = floor((h3(uint(id) + 5u) - 0.5) * 7.0 + 0.5) - 0.5; float d = floor(h.x * 3.0); vec3 st = d < 0.5 ? vec3(1, 0, 0) : d < 1.5 ? vec3(0, 1, 0) : vec3(0, 0, 1);
      vec3 A = node(i), B = node(i + st); float t = h.y, near = pow(abs(t * 2.0 - 1.0), 3.0); t = 0.5 + (t - 0.5) * (1.0 + 0.25 * near);
      float on = hv(i + st * 9.0 + 31.0) > 0.30 ? 1.0 : 0.0; p = mix(A, B, sat(t)); p += (h3(uint(id) + 77u) + h3(uint(id) + 191u) - 1.0) * (0.12 + 0.12 * near) + flow(p * 1.6) * 0.09; p *= 0.27;
      c = mix(vec3(0.62, 0.45, 1.0), vec3(1.0, 0.78, 0.55), near) * (0.5 + near); a = on * 0.17 * (1.0 - ss(0.80, 1.02, length(p)));
    }
  }
  void space(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    float t = uT * 0.10 + 1.42; t += 0.135 * sin(TAU * t); // each world stays a while before it becomes a grain
    float cls = floor(fract(h.w * 7.13) * 3.0), last = floor(t);
    // Which world this point is in now: one of the last three to appear.
    float back = mod(last - cls, 3.0), j = last - back, d = t - j;
    world(int(mod(j, 6.0)), h, id, p, c, s, a);
    float R = 5.2 * exp(-d * 1.72);
    p *= R; s *= max(R, 0.5); a *= ss(0.12, 0.46, d) * (1.0 - 0.5 * ss(1.2, 2.0, d));
    // (small, it is a grain: its light, not its whole swarm)
    a *= clamp(R * R * 0.17, 0.03, 1.0); a *= 1.0 - ss(2.6, 3.0, d);
  }`,
};

/**
 * Tiempo: a drop with a universe in it falls into the sea and raises a crown; there time stops, and
 * then goes back, and everything returns to the drop. The same points are the drop and the crown,
 * each on its own real path (thrown up and out, and falling), so it can be played both ways.
 */
export const time: Form = {
  name: 'time',
  uniforms: { uSplash },
  glsl: /* glsl */ `
  uniform vec2 uSplash;
  void time(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    const float SEA = -2.2, HIGH = 3.15, G = 9.0, GUP = 3.4, POUR = 0.72;
    float S = uSplash.x, W = uSplash.y, e = fract(h.w * 29.0); vec3 n = sph(h.xy), d, own; float in0; s = 0.0085;
    vec3 mid = vec3(0.0, SEA + HIGH - 0.5 * G * S * S, 0.0);
    // The drop: a skin that trembles, and what it carries.
    if (e < 0.22) { d = n * 0.92 * (1.0 + 0.030 * sin(n.y * 3.1 + W * 1.5) + 0.024 * sin(n.x * 4.3 - W * 1.2)); float rim = pow(1.0 - abs(dot(n, nrm(Cam - mid - d))), 3.0); own = mix(vec3(0.62, 0.80, 1.0), vec3(1.0, 0.86, 0.72), 0.5 - 0.5 * n.y); in0 = 0.003 + 0.16 * rim; }
    else if (e < 0.80) {
      float r = pow(h.x, 0.60), t = floor(h.z * 2.0) * PI + (h.y + fract(h.w * 13.0) + fract(h.w * 71.0) - 1.5) * (1.3 - 0.5 * r) - 2.9 * log(r + 0.08) + W * 0.12;
      d = vec3(cos(t) * r, (fract(h.w * 311.0) + fract(h.w * 517.0) - 1.0) * (0.03 + 0.12 * exp(-r * r * 22.0)), sin(t) * r) * 0.74; d.yz *= rot(0.62); d.xy *= rot(0.30);
      own = mix(vec3(1.0, 0.74, 0.44), vec3(0.40, 0.55, 1.0), ss(0.06, 0.55, r)); if (fract(h.w * 193.0) > 0.95) own = vec3(1.0, 0.34, 0.52) * 2.6; in0 = 0.003 + 0.024 * ss(0.3, 0.75, n3(vec3(d * 8.0)));
    } else { d = n * 0.86 * pow(h.z, 0.42); own = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.80, 0.55), step(0.6, fract(h.w * 57.0))); in0 = fract(h.w * 911.0) < 0.05 ? 0.42 : 0.0; }
    d.y *= 1.0 + 0.10 * min(S, 1.0);
    float land = sqrt(2.0 * (HIGH + d.y) / G), hit = sqrt(2.0 * HIGH / G), kind = fract(h.w * 83.0);
    if (S < land) { p = mid + d; c = own; a = in0; return; }
    // Where on the ring it goes up, and when.
    float J = 15.0, an = h.y * TAU, j = floor(h.y * J), old = fract(h.x * 17.0 + h.z), wait = POUR * (1.0 - old), first = ss(0.0, 0.07, S - land);
    float peak = (j + 0.5 + 0.7 * (h1(uint(j) + 5u) - 0.5)) / J * TAU, gapd = abs(fract(h.y * J) - 0.5) * 2.0, force = (0.80 + 0.42 * h1(uint(j) + 40u)) * (1.0 - 0.30 * gapd * gapd), up, out1; vec3 ball = vec3(0.0); float body = 0.0, light = 1.0;
    if (kind < 0.17) { // loose drops, each a small world
      float m = floor(h.z * 46.0); uint k = uint(m) * 13u + 7u; j = floor(h1(k) * J); an = (j + 0.5 + 0.7 * (h1(uint(j) + 5u) - 0.5) + 0.35 * (h1(k + 9u) - 0.5)) / J * TAU; wait = 0.05 * h1(k + 1u); up = 3.7 + 1.9 * pow(h1(k + 2u), 1.6); out1 = 1.25 + 0.75 * h1(k + 3u); body = 0.022 + 0.125 * pow(h1(k + 4u), 3.0); ball = n * body;
      float t = h1(k + 5u); own = t < 0.40 ? vec3(0.45, 0.68, 1.0) : t < 0.72 ? vec3(1.0, 0.76, 0.45) : t < 0.88 ? vec3(1.0, 0.50, 0.60) : vec3(0.60, 1.0, 0.86); old = 1.0;
    } else if (kind < 0.27) { up = 1.0 + 4.4 * h.x; out1 = 0.8 + 2.2 * h.z; wait *= 0.5; } // spray
    else { up = 3.75 * mix(0.90, force, old * old); if (old > 0.955) { ball = n * (0.030 + 0.045 * h1(uint(j) + 21u)); wait = 0.012; old = 1.0; an = peak; up = 3.75 * (0.80 + 0.42 * h1(uint(j) + 40u)); } // (at each tip, a pearl)
      out1 = 1.42 + 0.16 * h1(uint(j) + 70u) * old; an += (peak - an) * 0.72 * pow(ss(0.40, 1.0, old), 1.3) * ss(0.15, 0.7, S - hit - wait); }
    float u = S - hit - wait, r0 = 0.42 + 0.50 * rz(wait / POUR); vec3 way = vec3(cos(an), 0.0, sin(an));
    if (u <= 0.0) { p = mix(vec3(d.x, SEA + 0.02, d.z), way * r0 + vec3(0.0, SEA + 0.02, 0.0), first); c = own; a = in0 * 0.25 * (1.0 - first); return; }
    float y = up * u - 0.5 * GUP * u * u; p = way * (r0 + out1 * u + 0.22 * u * u) + vec3(0.0, SEA + y, 0.0) + ball;
    p += flow(p * 1.7) * 0.05 * u + (kind < 0.17 ? vec3(0.0) : (h3(uint(id) + 3u) - 0.5) * 0.025);
    if (kind < 0.17) { float face = dot(n, nrm(Cam - p)); float lit = ss(-0.5, 0.9, dot(n, nrm(vec3(-0.5, 0.65, 0.6)))), skin = n3(n * 3.2 + h1(uint(floor(h.z * 46.0))) * 40.0);
      c = own * (0.10 + 1.15 * lit * (0.45 + 0.9 * skin)) + vec3(0.8, 0.9, 1.0) * 1.6 * pow(sat(dot(n, nrm(vec3(-0.45, 0.6, 0.75)))), 28.0); a = face > 0.0 ? 0.30 * min(1.0, body * 14.0) : 0.0; }
    else if (kind < 0.27) { c = mix(own, vec3(0.80, 0.90, 1.0), 0.5); a = 0.16; }
    else {
      // The wall of water: thin, torn in places, brighter where it is seen edge on and at its lip.
      float pearl = step(0.999, old), edge = 1.0 - abs(dot(nrm(way + vec3(0.0, -0.45, 0.0)), nrm(Cam - p))), torn = n3(vec3(cos(an) * 6.0, sin(an) * 6.0, old * 2.6)), vein = n3(vec3(cos(an) * 19.0, sin(an) * 19.0, old * 2.0));
      c = mix(vec3(0.16, 0.36, 1.0), vec3(0.62, 0.84, 1.0), ss(0.35, 1.0, old)) * (0.30 + 1.5 * vein * vein); c = mix(c, own, 0.22) * (1.0 + 1.3 * ss(0.86, 1.0, old));
      a = pearl > 0.5 ? 0.10 * (0.5 + 0.5 * dot(n, nrm(vec3(-0.4, 0.7, 0.6)))) : (0.075 + 0.085 * edge * edge) * ss(0.18, 0.55, torn + 0.30 * (1.0 - old));
    }
    a *= ss(0.0, 0.05, y) * min(1.0, u * 9.0) * mix(0.30, 1.0, ss(0.0, 0.65, S - hit));
  }`,
};

/** Destino: a star, and everything somebody could set round it, opening like a flower. */
export const far: Form = {
  name: 'far',
  uniforms: { uFlower },
  glsl: /* glsl */ `
  uniform vec2 uFlower;
  void far(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    float e = fract(h.w * 29.0), shut = uFlower.x; s = 0.0085;
    if (e < 0.08) { vec3 n = sph(h.xy); p = n * (0.40 - 0.12 * shut) + vec3(0.0, 0.95 * shut, 0.0); c = fire(0.80 + 0.25 * n3(n * 7.0 + uT * 0.2)); a = 0.40; return; }
    if (e < 0.13) { float l = fract(h.z + uT * 0.07) * (1.0 - 0.6 * shut); vec3 n = sph(vec2(h.x, h.y)); p = n * (0.42 + 1.5 * l) + flow(n * 2.0 + l + uT * 0.05) * 0.12 * l; p.y += 0.95 * shut; c = fire(0.9 - l * 0.5); a = 0.30 * (1.0 - l); return; }
    if (e < 0.21) { // each time it opens, it lets go of what it was keeping
      float v = (uFlower.y - 3.4 * h.z) / (4.0 + 4.0 * fract(h.w * 193.0)); if (v <= 0.0 || v >= 1.0 || fract(h.w * 617.0) > 0.42) { p = vec3(0.0); c = p; a = 0.0; return; }
      vec3 n = sph(vec2(0.42 + 0.58 * h.x, h.y)); float go = 1.0 - pow(1.0 - v, 2.0);
      p = n * (0.45 + (0.9 + 3.6 * pow(fract(h.w * 311.0), 1.6)) * go) + vec3(0.0, 0.35 + 0.5 * v * v, 0.0) + flow(n * 1.6 + uT * 0.12) * 0.42 * v;
      c = mix(vec3(1.0, 0.80, 0.46), vec3(0.36, 1.0, 0.76), ss(0.15, 0.8, v)); c *= 1.0 + 9.0 * pow(fract(h.w * 57.0), 5.0); s = 0.0115; a = 0.95 * ss(0.02, 0.30, v) * (1.0 - v) * (1.0 - v); return; }
    // Petals of mirrors: each a leaf-shaped drift of small sheets on its own orbit.
    float J = 34.0, j = floor(h.x * J); uint uj = uint(j);
    float cap = (j + 0.5) / J, lat = mix(-0.95, 1.05, cap), lon = j * 2.39996 + uT * 0.05 * (1.0 + 0.5 * h1(uj));
    float l = h.y, wide = sin(PI * pow(l, 0.72)) * 0.34, k = (floor(h.z * 17.0) + 0.5) / 17.0 * 2.0 - 1.0;
    float open = 0.86 + 0.14 * sin(uT * 0.35 + j * 0.6), th = lat * open + l * (0.40 + 0.25 * cap), R = 0.80 + 1.95 * l;
    float cl = ss(0.0, 1.0, shut * 1.5 - 0.5 * (1.0 - cap)); // (the inner ones close first, and open last)
    th = mix(th, mix(0.10 + 0.75 * cap, 1.40, pow(l, 0.75)), cl); R = mix(R, 0.62 + (1.75 + 0.30 * cap) * l, cl); wide *= 1.0 + 0.25 * cl;
    vec3 u0 = vec3(cos(lon), 0.0, sin(lon)), sd = vec3(-sin(lon), 0.0, cos(lon));
    vec3 n = nrm(u0 * cos(th) + vec3(0.0, sin(th), 0.0) + sd * k * wide), up = nrm(cross(n, sd));
    float m = floor(l * 96.0); vec2 z = vec2(fract(h.w * 311.0), fract(h.w * 877.0)) - 0.5; l = (m + 0.5) / 96.0;
    p = n * (R - 0.22 * k * k * wide * 3.0) + (sd * z.x + up * z.y) * 0.028;
    float gl = pow(h1(uint(m) * 7u + uint(h.z * 17.0) * 131u + uj * 977u), 14.0), tw = 0.5 + 0.5 * sin(uT * 1.3 + m * 0.35 - j), edge = pow(abs(k), 6.0);
    c = mix(vec3(1.0, 0.78, 0.45), vec3(0.14, 0.86, 0.66), ss(0.05, 0.55, l)) * (0.16 + 0.30 * tw * tw + 0.85 * edge + 3.0 * gl * tw) * (1.15 - 0.65 * l);
    c += vec3(1.0, 0.70, 0.36) * 0.10 * cl * exp(-pow((l - 0.32) * 4.0, 2.0)); // closed, the star shines through
    a = 0.40 * (1.0 - 0.62 * cl);
  }`,
};

/** Infinito: one light becomes two, and each of those two. It stands on the water, and the water goes on with it downwards. */
export const infinite: Form = {
  name: 'infinite',
  uniforms: { uTree },
  glsl: /* glsl */ `
  uniform vec2 uTree;
  void infinite(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    float D = 12.0, k = D * pow(h.x, 0.60), n = floor(k), f = k - n; uint bits = uh(uint(id) * 2u + 1u), node = 1u;
    vec3 d = vec3(0.0, 1.0, 0.0), x = vec3(0.0, -2.35, 0.0), o = vec3(1.0, 0.0, 0.0); float len = 0.94, mine = 1.0;
    for (int i = 0; i < 12; i++) {
      float t = i < int(n) ? 1.0 : f;
      vec3 bow = o * 0.10 * len * sin(PI * t); // no branch is straight
      x += d * len * t + bow; if (i >= int(n)) break;
      uint b = (bits >> uint(i)) & 1u; node = node * 2u + b; vec3 r = h3(node);
      if (i < 9) mine *= b == (uint(i * 5 + 2) >> 1u & 1u) ? 1.0 : 0.0;
      float turn = 2.4 * float(i) + 1.1 * (r.x - 0.5) + (b == 1u ? PI : 0.0), lean = (0.20 + 0.48 * r.y * r.y + 0.10 * float(i < 3 ? 1 : 0)) * (1.0 + 0.10 * sin(uT * 0.35 + float(i) + r.z * 6.0));
      vec3 u1 = nrm(cross(d, vec3(0.31, 0.17, 0.93))), u2 = cross(d, u1); o = u1 * cos(turn) + u2 * sin(turn);
      d = nrm(d * cos(lean) + o * sin(lean) + vec3(0.0, 0.05, 0.0)); len *= 0.70 + 0.20 * r.z;
    }
    float g = n / D; p = x + (h3(uint(id) + 9u) + h3(uint(id) + 999u) - 1.0) * mix(0.020, 0.012, g); p.xz += 0.05 * sin(uT * 0.30 + p.y * 0.8) * g;
    // Light climbs and divides, again and again; one of the ways is yours.
    float w = fract(k / D - uT * 0.085), pulse = exp(-w * w * 380.0) + 0.6 * exp(-pow(fract(w + 0.5), 2.0) * 380.0);
    c = mix(vec3(0.34, 0.30, 1.0), vec3(0.95, 0.62, 1.0), ss(0.25, 1.0, g + 0.25 * (h1(node) - 0.5)));
    c *= 0.40 + 2.2 * pulse + 0.5 * ss(0.8, 1.0, g); c = mix(c, YOU * (1.5 + 1.8 * pulse), mine * ss(-0.1, 0.25, g + 0.1) * 0.85);
    s = 0.0088; a = mix(0.10, 0.42, ss(0.0, 0.5, g)) * (n >= D ? 0.0 : 1.0);
    // It keeps dividing: every branch ends in a light that is still climbing. Then the finest ones let go, and it starts again.
    float left = uTree.x + 0.7 * (h1(node + 77u) - 0.5) - k; if (left < 0.0) a = 0.0;
    float tip = exp(-left * left * 14.0) * ss(12.2, 11.2, uTree.x); c = mix(c, vec3(1.0, 0.86, 1.0) * 2.4, tip * 0.8); a *= 1.0 + 0.8 * tip;
    if (uTree.y >= 0.0 && k > 6.4) {
      float v = sat((uTree.y - 1.9 * fract(h.w * 53.0) - 0.9 * (D - k) / 5.0) / 3.0);
      p += (vec3(0.0, 1.5, 0.0) * (0.3 + h.y) + flow(p * 0.9 + uT * 0.10) * 0.55 + (h3(uint(id) + 5u) - 0.5) * 0.8) * v * v; c *= 1.0 + 1.2 * v * (1.0 - v); a *= (1.0 - v) * (1.0 - v);
    }
  }`,
};

/** Mente: somebody is looking. An iris of threads of light, each with its thoughts going through; it follows you (uGaze), and opens when you come near. */
export const mind: Form = {
  name: 'mind',
  glsl: /* glsl */ `
  void mind(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    float J = 420.0, j = floor(h.x * J), e = fract(h.w * 41.0), r = h.y, pu = 0.34 + 0.13 * uGaze.z + 0.012 * sin(uT * 0.9); s = 0.0085;
    float an = (j + 0.5) / J * TAU + 0.055 * (h1(uint(j) + 3u) - 0.5);
    float wav = 0.10 * (n3(vec3(cos(an) * 3.0, sin(an) * 3.0, r * 2.4 + 4.0)) - 0.5) + 0.035 * sin(r * 9.0 + j * 1.7) * r;
    float R = mix(pu, 1.0, r); an += wav;
    vec2 d = vec2(cos(an), sin(an)); float crypt = n3(vec3(d * 4.2, r * 3.0)), frill = ss(0.24, 0.30, r + 0.05 * sin(an * 23.0)) ;
    float th = fract(uT * (0.10 + 0.16 * h1(uint(j) + 9u)) + h1(uint(j) + 5u)), pulse = exp(-pow((r - th) * 16.0, 2.0)) * step(0.55, h1(uint(j) + 21u));
    p = vec3(d * R + (h3(uint(id)).xy - 0.5) * 0.006, 0.20 * (1.0 - R * R) - 0.05 * ss(0.3, 0.7, crypt));
    c = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.76, 0.34), frill); c = mix(c, vec3(0.62, 0.80, 0.86), ss(0.62, 0.98, r) * 0.55);
    c *= (0.24 + 0.85 * ss(0.35, 0.75, crypt) + 0.7 * exp(-pow((r - 0.26) * 14.0, 2.0))) * (1.0 - 0.72 * ss(0.86, 1.0, r)); c += vec3(1.0, 0.86, 0.60) * pulse * 2.6;
    a = 0.44;
    if (e < 0.10) { // the ring where it ends, and what it has not caught yet
      float b = h.y * TAU, o = pow(h.z, 2.2); p = vec3(vec2(cos(b), sin(b)) * (1.0 + 0.85 * o) , -0.05 - 0.3 * o) + flow(vec3(cos(b), sin(b), o) * 2.0 + uT * 0.07) * 0.10 * o; c = vec3(1.0, 0.72, 0.38); a = 0.34 * exp(-o * 3.4); }
    else if (e < 0.115) { p = sph(h.xy) * 0.030; p.xy += vec2(-0.13, 0.15) * pu * 2.0; p.z += 0.30; c = vec3(1.0, 0.95, 0.88); a = 0.5; } // the window in it
    if (uGaze.w > 0.0) { // it blinks: the light gathers where the lids meet
      float x2 = p.x * p.x, shut = -0.34 + 0.17 * x2, hi = mix(1.25 + 0.6 * exp(-x2), shut, uGaze.w), lo = mix(-1.25 - 0.6 * exp(-x2), shut, ss(0.35, 1.0, uGaze.w)), y = clamp(p.y, lo, hi);
      if (y != p.y) { a *= 0.045 * ss(1.35, 0.6, abs(p.x)) * ss(0.0, 0.25, uGaze.w); p.y = y + (h.z - 0.5) * 0.035; p.z = max(p.z, 0.1); }
      a *= 1.0 - 0.97 * ss(0.62, 0.96, uGaze.w); // (shut, it goes dark: nothing is left but a thread)
    }
    p *= 2.05; p.yz *= rot(-uGaze.y); p.xz *= rot(-uGaze.x); p.xy += uGaze.xy * 0.62;
  }`,
};

/** Abismo: under the water. Shafts from the surface, the snow of the sea, and far down two small lights (drawn apart). */
export const abyss: Form = {
  name: 'abyss',
  uniforms: { uPair, uPairAt, uCall, uFall },
  glsl: /* glsl */ `
  uniform vec3 uPair[2], uPairAt; uniform vec2 uCall; uniform float uFall;
  void abyss(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    float e = fract(h.w * 37.0);
    if (q.x > 0.5) { // seen whole, small, among the others: a round of surface and what comes down from it
      float r = rz(h.x) * 1.9, an = h.y * TAU; vec2 x = vec2(cos(an), sin(an)) * r; float ca = pow(1.0 - abs(n3(vec3(x * 2.0, uT * 0.25)) * 2.0 - 1.0), 5.0); s = 0.012;
      if (e < 0.40) { p = vec3(x.x, 1.7 + 0.10 * sin(x.x * 3.0 + uT), x.y); c = mix(vec3(1.0, 0.35, 0.45), vec3(1.0, 0.86, 0.80), ca) * (0.12 + 1.6 * ca); a = 0.5 * (1.0 - ss(1.5, 1.9, r)); }
      else { float j = floor(h.x * 13.0), k = h.y; vec2 o = (h2(uint(j) + 4u) - 0.5) * 2.4; float w = 0.25 + 0.55 * h1(uint(j) + 9u); p = vec3(o.x + (h.z + fract(h.w * 91.0) - 1.0) * w + k * 0.5, 1.7 - k * 3.7, o.y + (fract(h.w * 517.0) - 0.5) * w);
        c = mix(vec3(1.0, 0.50, 0.56), vec3(0.22, 0.30, 0.70), k); a = 0.26 * pow(1.0 - k, 1.6) * (0.4 + 0.6 * sin(uT * 0.4 + j * 2.0) * sin(uT * 0.4 + j * 2.0)); }
      p.yz *= rot(-0.42);
      return;
    }
    {
      vec3 u = vec3(h.x, fract(h.y - uT * 0.0045 - uFall), h.z) - 0.5; p = u * vec3(30.0, 11.0, 22.0) + flow(u * 6.0 + uT * 0.05) * 0.5; float lit = 0.25 + 0.75 * ss(-4.0, 4.0, p.y); c = mix(vec3(0.45, 0.62, 0.90), vec3(1.0, 0.70, 0.78), step(0.90, fract(h.w * 771.0))) * lit; s = 0.007 + 0.022 * pow(fract(h.w * 133.0), 14.0); float who = fract(h.w * 57.0); a = who < 0.10 ? 0.55 : 0.0;
      // What drifts near the two lights is lit by them.
      if (who > 0.90) { vec3 g = h3(uint(id) + 3u) + h3(uint(id) + 41u) + h3(uint(id) + 97u) - 1.5; p = uPairAt + g * 2.3 + flow(g * 2.2 + uT * 0.06) * 0.22; s = 0.0062 + 0.010 * pow(fract(h.w * 133.0), 9.0); a = 0.20; c = vec3(0.0); }
      vec3 d0 = p - uPair[0], d1 = p - uPair[1]; c += YOU * (0.9 * exp(-dot(d0, d0) * 5.0) + 0.16 * exp(-dot(d0, d0) * 0.8)) + vec3(1.0, 0.36, 0.46) * (1.1 * exp(-dot(d1, d1) * 5.0) + 0.18 * exp(-dot(d1, d1) * 0.8));
      // Each call opens through the water, and what it touches lights up for a moment.
      float r0 = length(d0), r1 = length(d1), w0 = r0 - uCall.x * 0.62, w1 = r1 - uCall.y * 0.62;
      c += YOU * 0.75 * exp(-w0 * w0 * 26.0) * exp(-r0 * 1.1) * ss(4.2, 1.2, uCall.x) + vec3(1.0, 0.40, 0.50) * 0.85 * exp(-w1 * w1 * 26.0) * exp(-r1 * 1.1) * ss(4.2, 1.2, uCall.y);
    }
  }`,
};

/** Vida: a heart (Vida's own, baked from its solid): fibres, the arteries that feed it, and the heat it gives off. */
export const life: Form = {
  name: 'life',
  uniforms: { uHeartP, uHeartN },
  glsl: /* glsl */ `
  uniform sampler2D uHeartP, uHeartN;
  void life(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    ivec2 e = ivec2(id % ${HEART}, (id / ${HEART}) % ${HEART}); vec4 P = texelFetch(uHeartP, e, 0); vec3 n = texelFetch(uHeartN, e, 0).xyz;
    // The wave of a beat starts high and wrings the ventricles from the tip up.
    float on = beat(uT * 0.98 - (0.5 - P.y) * 0.05), K = 1.62; p = P.xyz;
    float grip = on * (P.w < 0.5 ? 1.0 : -0.35); p -= n * grip * 0.055; p.xz *= rot(-grip * 0.10 * (0.4 - p.y));
    float ang = atan(P.z, P.x), fib = sin(ang * 26.0 + P.y * 30.0 + n3(P.xyz * 5.0) * 5.0), twig = 1.0 - ss(0.0, 0.05, abs(n3(P.xyz * 6.5 + 14.0) - 0.5));
    float face = dot(n, nrm(Cam / K - p)), rim = pow(1.0 - abs(face), 2.2), side = 0.5 + 0.5 * dot(n, nrm(vec3(-0.45, 0.65, 0.6)));
    float ves = P.w > 0.5 ? 1.0 : 0.0, end = ves * fract(P.w), art = (1.0 - ves) * P.w / 0.45;
    float l = (0.07 + 0.26 * ss(0.2, 1.0, fib) + twig * 0.16 * (1.0 - ves) + ves * 0.16) * (0.25 + 1.05 * side * side) + rim * 0.55 + art * 1.15; l *= 0.62 + 0.95 * on;
    c = fire(0.22 + l * 0.46 + on * 0.12) * (0.35 + l); if (P.w > 0.5) c = mix(c, vec3(1.0, 0.52, 0.34) * (0.3 + l), 0.45);
    s = 0.0058 * K; a = (face < 0.0 ? 0.045 : 1.0) * mix(0.50, 0.40, ves) * step(0.0, P.w);
    p += (n * (0.02 + 0.14 * h.y) + flow(p * 2.0 + uT * 0.12) * 0.10) * end * end; a *= (1.0 - end) * (1.0 - end * h.z);
    if (h.w > 0.88) { float v = fract(h.y + uT * (0.05 + 0.06 * h.x)); p += n * v * 0.32 + vec3(0.0, v * v * 1.1, 0.0) + flow(p * 1.4 + uT * 0.15 + h.z * 4.0) * v * 0.24; c = fire(0.85 - v * 0.7) * 1.3; s *= 1.0 - v * 0.5; a = 0.5 * ss(0.0, 0.12, v) * (1.0 - v) * step(0.0, P.w); }
    p = p * K + vec3(0.0, -0.45, 0.0);
  }`,
};

/** The seven over the horizon, each small and whole, waiting. uSpots: where each one is and how large. */
const PIECES = [space, time, far, infinite, mind, abyss, life];
export const seven: Form[] = PIECES.map((f, k) => ({
  name: 'one',
  uniforms: { uSpots, ...f.uniforms },
  glsl: [f.glsl as string, /* glsl */ `
  uniform vec4 uSpots[7];
  void one(vec4 h, int id, vec4 q, out vec3 p, out vec3 c, out float s, out float a) {
    vec4 S = uSpots[${k}]; vec3 was = Cam; Cam = (Cam - S.xyz) / S.w;
    ${f.name}(h, id, vec4(1.0), p, c, s, a);
    // (small, the same light would burn: each keeps the brightness it has up close)
    p = p * S.w + S.xyz; s = max(s * S.w, 0.004) * 1.5; a *= ${k ? '0.60' : '1.14'}; Cam = was;
  }`],
}));
