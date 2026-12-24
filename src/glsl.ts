/** The GLSL everything here can use: hashes, noise that never makes a NaN, turns, and the series' colours. */
export const COMMON = /* glsl */ `
  #define PI 3.14159265
  #define TAU 6.2831853
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
  float rz(float x) { return sqrt(max(x, 0.0)); }
  vec3 nrm(vec3 v) { return v / max(length(v), 1e-6); }
  uint uh(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
  float h1(uint n) { return float(uh(n) >> 8) / 16777216.0; }
  vec2 h2(uint n) { return vec2(h1(n * 2u + 17u), h1(n * 2u + 91u)); }
  vec3 h3(uint n) { return vec3(h1(n * 3u + 5u), h1(n * 3u + 71u), h1(n * 3u + 333u)); }
  float hv(vec3 p) { ivec3 i = ivec3(floor(p)); return h1(uint(i.x + 4096) * 73856093u ^ uint(i.y + 4096) * 19349663u ^ uint(i.z + 4096) * 83492791u); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hv(i), hv(i + vec3(1,0,0)), f.x), mix(hv(i + vec3(0,1,0)), hv(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hv(i + vec3(0,0,1)), hv(i + vec3(1,0,1)), f.x), mix(hv(i + vec3(0,1,1)), hv(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  /** A cheap flow without sources: three crossed sines, twice. */
  vec3 flow(vec3 p) {
    vec3 a = vec3(sin(p.y * 1.7 + p.z * 1.1), sin(p.z * 1.9 + p.x * 1.3), sin(p.x * 1.6 + p.y * 1.2));
    vec3 q = p * 2.3 + a * 1.4;
    return a + 0.5 * vec3(cos(q.z + q.y * 0.7), cos(q.x + q.z * 0.6), cos(q.y + q.x * 0.8));
  }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  vec3 sph(vec2 u) { float z = u.x * 2.0 - 1.0, a = u.y * TAU, r = rz(1.0 - z * z); return vec3(r * cos(a), z, r * sin(a)); }
  /** Living fire, 0 (dying ember) … 1 (white heat). */
  vec3 fire(float t) {
    t = sat(t);
    vec3 a = mix(vec3(0.16, 0.012, 0.004), vec3(0.95, 0.16, 0.03), ss(0.0, 0.35, t));
    a = mix(a, vec3(1.0, 0.45, 0.16), ss(0.3, 0.62, t));
    return mix(a, vec3(1.0, 0.86, 0.68), ss(0.6, 1.0, t));
  }
  const vec3 YOU = vec3(0.32, 1.0, 0.78);
  /** A heartbeat (two knocks), t in beats. */
  float beat(float t) { float f = fract(t); return exp(-pow((f - 0.12) * 14.0, 2.0)) + 0.55 * exp(-pow((f - 0.34) * 13.0, 2.0)); }
`;
export const FULLSCREEN = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
