import * as THREE from 'three';
import { COMMON } from './glsl';

/**
 * The sea and its horizon, drawn per pixel behind the light: water that reflects the swarm as it is
 * this instant, and, with the camera under it, the surface from below. The lens itself crosses the
 * water line: for a moment half the frame is above and half below.
 */
export function createSea() {
  const u = {
    tMirror: { value: null as THREE.Texture | null }, tWaves: { value: null as THREE.Texture | null }, uWaves: { value: new THREE.Vector3() },
    uInv: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uFocus: { value: new THREE.Vector3() },
    uRes: { value: new THREE.Vector2(1600, 900) }, uFocal: { value: 900 }, uT: { value: 0 }, uGlass: { value: 0.11 },
    /** The light on the horizon: its colour, how much, and how much of a day is coming. */
    uGlow: { value: new THREE.Vector3(.6, .75, 1) }, uLine: { value: 0 }, uDawn: { value: 0 }, uShow: { value: 1 }, uTaps: { value: 5 },
  };
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        precision highp int;
        uniform sampler2D tMirror, tWaves; uniform vec3 uWaves, uCam, uFocus, uGlow; uniform mat4 uInv, uVP; uniform vec2 uRes; uniform float uGlass;
        uniform float uT, uLine, uDawn, uFocal, uShow, uTaps; varying vec2 vN;
        ${COMMON}
        float stars(vec3 r, float e, float k) {
          vec3 a = abs(r); vec2 q; float f;
          if (a.x > a.y && a.x > a.z) { q = r.yz / a.x; f = r.x > 0.0 ? 1.0 : 2.0; } else if (a.y > a.z) { q = r.xz / a.y; f = 3.0; } else { q = r.xy / a.z; f = r.z > 0.0 ? 5.0 : 6.0; }
          vec2 g = q * e, c = floor(g); vec2 o = vec2(hv(vec3(c, f * 31.0 + k)), hv(vec3(c, f * 47.0 + k))) * 0.8 + 0.1;
          float d = length(g - c - o) * uFocal / e; return pow(hv(vec3(c, f * 17.0 + k)), 26.0) * exp(-d * d * 0.8);
        }
        /** The night over the sea: a line of light where they meet (thin: not in what the water gives back), and with the dawn, what comes over it. */
        vec3 sky(vec3 r, float thin) {
          float y = max(r.y, 0.0), az = 0.30 + 0.70 * pow(sat(0.5 - 0.5 * r.z / max(length(r.xz), 1e-4)), 5.0);
          vec3 c = vec3(0.0020, 0.0028, 0.0052) * (1.0 - 0.4 * y);
          c += uGlow * uLine * az * (0.018 * exp(-y * 7.0) + 0.05 * exp(-y * 34.0) + 0.42 * thin * exp(-y * 420.0));
          vec3 dawn = mix(vec3(1.0, 0.44, 0.22), vec3(0.16, 0.24, 0.50), ss(0.0, 0.30, y));
          float to = pow(sat(-r.z / max(length(r.xz), 1e-4)), 14.0);
          c += dawn * uDawn * ((0.10 + 0.90 * to) * (0.060 * exp(-y * 4.6) + 0.16 * exp(-y * 15.0)) + (0.06 + 0.94 * to * to) * 0.55 * mix(0.25, 1.0, thin) * exp(-y * 150.0));
          return c;
        }
        /** The slope of the water at a place; waves finer than the pixel are left out (w: how much was lost). */
        vec3 slope(vec2 x, float foot) {
          vec2 s = vec2(0.0); float lost = 0.0, f = 0.60, a = 0.034; mat2 m = rot(0.9);
          for (int i = 0; i < 6; i++) {
            float k = 1.0 - ss(0.25, 0.9, foot * f); vec2 q = x * f + vec2(0.31, 0.62) * uT * (0.35 + 0.13 * float(i)); float e = 0.18;
            if (k > 0.0) { float z = uT * 0.16 + float(i) * 7.0, n = n3(vec3(q, z)); s += a * k * vec2(n3(vec3(q + vec2(e, 0.0), z)) - n, n3(vec3(q + vec2(0.0, e), z)) - n) / e; }
            lost += a * (1.0 - k); x = m * x; f *= 2.05; a *= 0.86;
          }
          return vec3(s, lost);
        }
        vec2 rings(vec2 x) {
          vec2 q = (x - uWaves.xy) / uWaves.z + 0.5; vec2 o = abs(q - 0.5); if (max(o.x, o.y) > 0.49) return vec2(0.0);
          float e = 1.0 / 256.0; return vec2(texture2D(tWaves, q + vec2(e, 0.0)).x - texture2D(tWaves, q - vec2(e, 0.0)).x, texture2D(tWaves, q + vec2(0.0, e)).x - texture2D(tWaves, q - vec2(0.0, e)).x) * 1.6;
        }
        /** What is seen from a place on the water along a ray that goes up: the light (its upside-down twin) and the sky. */
        vec3 mirror(vec3 P, vec3 R, float lod) {
          vec3 Q = P + R * max(length(uFocus.xz - P.xz), 1.0); Q.y = -Q.y;
          vec4 c = uVP * vec4(Q, 1.0); vec2 q = c.xy / c.w; vec2 o = abs(q);
          if (c.w < 0.1) return vec3(0.0);
          return textureLod(tMirror, q * 0.5 + 0.5, lod).rgb * (1.0 - ss(0.9, 1.0, o.x)) * (1.0 - ss(0.96, 1.05, o.y));
        }
        vec3 above(vec3 r, vec3 cam) {
          float h = max(cam.y, 0.02); vec3 o = vec3(0.0);
          float up = ss(-1.0, 1.0, r.y * uFocal); // (the line itself, without steps when it leans)
          vec3 air = vec3(0.0); if (up > 0.0) air = sky(r, 1.0) + vec3(0.85, 0.92, 1.0) * (stars(r, 70.0, 0.0) + 0.6 * stars(r, 130.0, 9.0)) * 0.55 * ss(0.01, 0.16, r.y) * (1.0 - 0.7 * uDawn);
          if (up < 1.0) {
          r.y = min(r.y, -0.0004); float t = h / -r.y; vec3 P = cam + r * t; float foot = t / uFocal / max(-r.y, 0.03);
          vec3 s = slope(P.xz, foot); vec2 g = s.xy + rings(P.xz);
          vec3 N = nrm(vec3(-g.x, 1.0, -g.y));
          float F = 0.03 + 0.97 * pow(1.0 - sat(dot(-r, N)), 4.0);
          vec3 R = reflect(r, N); R.y = abs(R.y);
          // Rough water smears a light towards the eye: several looks along that way.
          vec2 way = nrm(vec3(r.x, 0.0, r.z)).xz; vec3 m = vec3(0.0); float rough = 0.030 + s.z * 0.55, j = hv(vec3(gl_FragCoord.xy, 3.0)) - 0.5, W = 0.0;
          for (float i = 0.0; i < 7.0; i++) {
            if (i >= uTaps) break;
            float k = ((i + j + 0.5) / uTaps - 0.5) * 2.0, w = 1.0 - 0.75 * k * k; vec2 q = g + way * k * rough;
            vec3 R1 = reflect(r, nrm(vec3(-q.x, 1.0, -q.y))); R1.y = max(R1.y, 0.002); m += mirror(P, R1, 0.6 + rough * 18.0) * w; W += w;
          }
          m /= W;
          vec3 body = vec3(0.0012, 0.0028, 0.0044) + mirror(P, vec3(R.x, max(R.y, 0.05), R.z), 5.0) * 0.05;
          vec3 c = body + sky(R, 0.0) * F * 0.8 + m * (0.16 + 0.84 * F);
          o = mix(sky(vec3(r.x, 0.004, r.z), 0.5), c, exp(-t * 0.0045));
          }
          return mix(o, air, up);
        }
        vec3 deep(float y) { return mix(vec3(0.0010, 0.0022, 0.0060), vec3(0.010, 0.030, 0.052), ss(-0.7, 0.95, y)); }
        /** From below: the round window of the surface, and beyond its edge the deep, mirrored. */
        vec3 below(vec3 r, vec3 cam) {
          float d = max(-cam.y, 0.02); vec3 c = deep(r.y);
          // Light comes down leaning, in shafts that never stay.
          // (just under the surface it is still full of light; it goes out on the way down)
          float near = exp(-d * 0.75); c += vec3(0.004, 0.017, 0.027) * near * (0.45 + 0.55 * ss(-0.55, 0.35, r.y));
          vec3 S = nrm(vec3(-0.16, 0.86, -0.48)), s1 = nrm(cross(S, vec3(0.0, 0.0, 1.0))), s2 = cross(S, s1); vec2 q = vec2(dot(r, s1), dot(r, s2)); vec2 o = q / max(length(q), 1e-4);
          float sh = n3(vec3(o * 7.0, uT * 0.07)) * 0.55 + n3(vec3(o * 17.0 + 5.0, uT * 0.11)) * 0.45, ang = acos(clamp(dot(r, S), -1.0, 1.0));
          c += (vec3(0.10, 0.26, 0.34) + vec3(0.30, 0.13, 0.15) * exp(-ang * 1.6)) * (0.25 + 1.5 * pow(ss(0.36, 0.78, sh), 1.6)) * 0.30 * exp(-ang * 1.75) * (1.0 + 0.25 * near);
          if (r.y > 0.002) {
            float t = d / r.y; vec3 P = cam + r * t; vec3 s = slope(P.xz * 1.1, t / uFocal / max(r.y, 0.05)); vec2 g = s.xy * 1.5 + rings(P.xz);
            vec3 N = nrm(vec3(g.x, -1.0, g.y)); vec3 T = refract(r, N, 1.33);
            float open = dot(T, T) > 0.0 ? ss(0.0, 0.55, T.y) : 0.0;
            float sun = pow(sat(dot(nrm(T + 1e-5), nrm(vec3(-0.12, 0.9, -0.42)))), 22.0) * step(0.01, open);
            float ca = pow(1.0 - abs(n3(vec3(P.xz * 1.5, uT * 0.30)) + n3(vec3(P.xz * 3.7 + 7.0, uT * 0.45)) * 0.5 - 0.75) * 1.6, 6.0);
            vec3 w = vec3(0.16, 0.36, 0.44) * open * 0.26 + vec3(1.0, 0.76, 0.72) * (sun * 1.8 + max(ca, 0.0) * open * 0.13);
            w += c * (1.0 - open); // beyond the window, the deep comes back
            c = mix(c, w, exp(-t * 0.055));
          }
          return c;
        }
        void main() {
          vec4 w = uInv * vec4(vN, 1.0, 1.0); vec3 r = normalize(w.xyz / w.w); // (uInv carries no translation)
          // Where the water cuts the lens.
          float cut = uCam.y + uGlass * (vN.y + 0.08 * sin(vN.x * 1.9 + uT * 0.9));
          float dry = ss(-0.03, 0.03, cut / uGlass); vec3 c = vec3(0.0); // (a film of water on the glass: the edge is clear, but not a blade)
          if (dry > 0.0) c += dry * above(r, vec3(uCam.x, max(uCam.y, 0.02), uCam.z));
          if (dry < 1.0) c += (1.0 - dry) * below(r, vec3(uCam.x, min(uCam.y, -0.02), uCam.z));
          // (no bright line there: only the change from air to water, a little soft)
          c *= 1.0 - 0.28 * exp(-cut * cut / (uGlass * uGlass) * 480.0) * ss(1.25, 0.8, abs(uCam.y) / uGlass);
          gl_FragColor = vec4(max(c, 0.0) * uShow, 1.0);
        }`,
      depthTest: false, depthWrite: false, toneMapped: false,
    }),
  );
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u };
}
