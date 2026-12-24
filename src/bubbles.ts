import * as THREE from 'three';

/**
 * The air the camera takes down with it when it goes into the sea: it is dragged under, stops, and
 * goes back up, each bubble at the pace of its size. Loose and round, never in a row.
 */
export function createBubbles(count = 240) {
  const P = new Float32Array(count * 3), W = new Float32Array(count);
  let e = 0x51ed270b; const next = () => { e ^= e << 13; e ^= e >>> 17; e ^= e << 5; return (e >>> 0) / 4294967296; };
  for (let i = 0; i < count; i++) { P[i * 3] = next(); P[i * 3 + 1] = next(); P[i * 3 + 2] = next(); W[i] = next(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aW', new THREE.BufferAttribute(W, 1));
  const u = { /** Where it went in, and how long ago (s). */ uAt: { value: new THREE.Vector3() }, uK: { value: 99 }, uFocal: { value: 900 }, uPx: { value: 1 } };
  const mesh = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      attribute float aW; uniform vec3 uAt; uniform float uK, uFocal, uPx; varying float vA, vR;
      void main() {
        float k = uK - 0.35 * fract(aW * 71.0), size = 0.005 + 0.019 * pow(aW, 4.0), out1 = 1.0 - exp(-max(k, 0.0) * 2.6);
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = vR = 0.0;
        if (k <= 0.0 || uK > 6.0) return;
        vec3 p = uAt + vec3((position.x - 0.5) * (3.0 + 5.0 * out1), 0.0, 1.2 - position.z * 9.0);
        p.y = -0.04 - (0.25 + 3.6 * position.y * position.y) * out1 + (0.22 + 9.0 * size) * k;
        p.x += sin(k * (3.0 + 4.0 * fract(aW * 13.0)) + aW * 40.0) * 0.05; p.z += cos(k * 3.3 + aW * 90.0) * 0.05;
        if (p.y > -0.015) return;
        vec4 mv = viewMatrix * vec4(p, 1.0); float z = -mv.z; if (z < 0.12) return;
        float r = size * uFocal / z, R = clamp(r, 0.8 * uPx, 30.0 * uPx);
        gl_Position = projectionMatrix * mv; gl_PointSize = 2.0 * R + 1.0; vR = R / uPx;
        vA = min(1.0, r * r / (R * R)) * smoothstep(0.12, 0.6, z) * smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(2.6, 5.4, uK)) * exp(-z * 0.10);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA, vR;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard;
        float rim = smoothstep(0.55, 0.88, d) * (1.0 - smoothstep(0.90, 1.0, d)), glint = exp(-dot(q - vec2(-0.32, -0.38), q - vec2(-0.32, -0.38)) * 26.0), dot1 = exp(-d * d * 3.0);
        float big = smoothstep(2.0, 5.0, vR);
        gl_FragColor = vec4(vec3(0.40, 0.60, 0.68) * vA * mix(dot1 * 0.55, rim * (0.30 + 0.35 * max(-q.y, 0.0)) + glint * 1.1 + 0.025, big), 1.0);
      }`,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return { mesh, u };
}
