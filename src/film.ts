import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** The film: HDR, bloom, ACES, a little grain and vignette (the series'). No depth: everything is light, added. */
const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const Shoulder = {
  uniforms: { tDiffuse: { value: null } }, vertexShader,
  // Many points on one spot stay the colour they are; and never a colour that is not a number.
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() { vec3 c = texture2D(tDiffuse, vUv).rgb; bool ok = c.r > -1.0 && c.r < 1e6 && c.g > -1.0 && c.g < 1e6 && c.b > -1.0 && c.b < 1e6;
      vec3 k = ok ? max(c, 0.0) : vec3(0.0); float m = max(k.r, max(k.g, k.b)); k *= m > 1.0 ? (1.0 + log(m) * 1.1) / m : 1.0; gl_FragColor = vec4(k, 1.0); }`,
};
const Finish = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uWet: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } }, vertexShader,
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uTime, uWet; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // Water on the glass: what is seen through it bends, and runs down.
    vec2 vWet() { if (uWet <= 0.0) return vUv; vec2 q = vUv * vec2(uRes.x / uRes.y, 1.0), a = vec2(sin(q.x * 9.0 + sin(q.y * 5.0 + uTime * 1.6) * 1.7), sin(q.y * 7.0 + uTime * 2.6 + sin(q.x * 8.0) * 1.9)); return clamp(vUv + (a.yx * 0.6 + a * a.yx) * 0.013 * uWet, 0.0, 1.0); }
    void main() {
      vec2 vUv = vWet(); vec2 c = vUv - 0.5, off = c * dot(c, c) * 0.008;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      col *= mix(1.0, smoothstep(1.0, 0.2, length(c * vec2(min(uRes.x / uRes.y, 1.7), 1.0))), 0.4);
      col += (hash(vUv * uRes + fract(uTime * 7.0) * 311.0) - 0.5) * 0.016;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createFilm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(Shoulder));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .5, .62, .12);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(Finish);
  composer.addPass(finish);
  return {
    bloom, /** How much water is left on the glass, 0 … 1. */ wet: finish.uniforms.uWet,
    size(w: number, h: number, dpr: number) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h); finish.uniforms.uRes.value.set(w * dpr, h * dpr); },
    render(t: number) { finish.uniforms.uTime.value = t; composer.render(); },
  };
}
