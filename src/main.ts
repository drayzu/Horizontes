import * as THREE from 'three';
import { apply as applyLang, lang } from './i18n';
import { createSwarm, createLights, type Light } from './swarm';
import { createSea } from './sea';
import { createHand } from './hand';
import { createFilm } from './film';
import { bake } from './oven';
import { HEART_SDF } from './forms/heart-sdf';
import { HEART, LETTERS, abyss, far, infinite, letters, life, mind, seven, slots, space, time } from './forms/forms';
import { createBubbles } from './bubbles';
import { breath as ears, sceneAt, sound, strike } from './sound';
import earth from './textures/earth.webp';

declare global { interface Window { site?: () => Record<string, unknown>; renderAt?: (t: number, p: number, intro?: number, over?: [number, number, number]) => void; sceneReady?: boolean } }

/**
 * One sea at night and one horizon. A light opens into a line, the name of the series stands up from
 * it, and scrolling flies low over the water behind a swarm that becomes each piece, always with its
 * reflection. Abismo is the sea itself: the camera goes under. After Vida, the day begins, with the
 * seven over the horizon.
 */
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const body = document.body;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const capture = params.has('capture'); // ?capture: frames drawn on demand by renderAt (tools/); &ui keeps the words
if (capture && !params.has('ui')) body.classList.add('capture');

applyLang();
if (import.meta.env.BASE_URL !== '/') { // the DCC copy points back to GitHub Pages instead of to itself
  const other = $<HTMLAnchorElement>('#other-home');
  other.href = 'https://drayzu.github.io/'; other.textContent = 'DRAYZU.GITHUB.IO';
}

// ------------------------------------------------------------------ renderer (or the plain list, without WebGL)
const canvas = $<HTMLCanvasElement>('#gl');
const plain = () => { body.classList.remove('locked'); body.classList.add('nogl', 'ready'); };
let renderer: THREE.WebGLRenderer;
try {
  if (params.has('list')) throw 0;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: capture });
} catch {
  plain();
  throw new Error('WebGL is not available; showing the list instead.');
}
const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
const COUNT = small ? 170000 : 420000;
let dpr = capture ? devicePixelRatio : Math.min(devicePixelRatio, small ? 1.6 : 1.75);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .02, 900);
const film = createFilm(renderer, scene, camera);
const sea = createSea(), swarm = createSwarm(COUNT), lights = createLights(), hand = createHand(renderer), bubbles = createBubbles();
scene.add(sea.mesh, swarm.group, lights.mesh, bubbles.mesh);
const mirror = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
sea.u.tMirror.value = mirror.texture;

// ------------------------------------------------------------------ the journey
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FORMS = [letters, space, time, far, infinite, mind, abyss, life];
/** Where each piece is, always further towards the horizon. */
const AT = [V(0, 0, 0), V(5, 2.45, -36), V(-13, 2.2, -70), V(9, 2.0, -104), V(-9, 2.35, -138), V(9, 2.45, -172), V(0, -4.6, -204), V(-8, 2.45, -238), V(0, 0, -282)];
const GAIN = [.082, .55, .34, .19, .13, .12, .8, .40, .42];
/** The line on the horizon (its strength and its colour) and how much of the day has come. */
const BLOOM = [.15, .3, .28, .28, .26, .15, .3, .28, .3];
const LINE = [1, .8, .8, .8, .8, .8, .5, .35, .25], DAWN = [0, 0, 0, 0, 0, 0, 0, .34, 1];
const HUE = [0xbfd4ff, 0xffb59c, 0xa9c4ff, 0x9fe8d2, 0xc9b4ff, 0xffdba6, 0xff9fb4, 0xffc4a3, 0xffc4a3].map(h => new THREE.Color(h));
const LAST = FORMS.length; // (the last stop is the seven together)
interface Stop { pos: THREE.Vector3; to: THREE.Vector3; fov: number }
let STOPS: Stop[] = [], halfName = 6;
const SPOTS = Array.from({ length: 7 }, () => new THREE.Vector4()), ATLAS = new THREE.Vector3();

/** Where the camera stands at each stop: the piece to the right of its words, or above them on a tall screen. */
function compose() {
  const asp = innerWidth / innerHeight, tall = asp < .95, words = !tall && !(capture && !params.has('ui'));
  const back = tall ? Math.min(1.75, .95 / asp) : asp < 1.45 ? 1.2 : 1; // narrow: from further away, so it fits
  const look = (k: number, off: THREE.Vector3, side: number, up: number, fov = 46): Stop => {
    const pos = AT[k].clone().add(off.clone().setX(off.x * back).setZ(off.z * back));
    const f = AT[k].clone().sub(pos).setY(0).normalize(), right = V(-f.z, 0, f.x);
    return { pos, to: AT[k].clone().addScaledVector(right, words ? -side : 0).add(V(0, tall ? up - 2.0 * back : up, 0)), fov };
  };
  const hv = Math.tan(THREE.MathUtils.degToRad(23)), hd = tall ? 13 : 14;
  halfName = Math.min(hd * hv * asp * .80, 8.4);
  const S = 2.15;
  STOPS = [
    { pos: V(0, .2, hd), to: V(0, tall ? .4 : .62, 0), fov: 46 },
    look(1, V(-1.6, -1.5, 11), S, -.75), look(2, V(2.2, -.75, 11), S, -.65), look(3, V(-2.4, -1.05, 11.2), S + .1, -.35),
    look(4, V(1.8, -1.45, 11), S, -.7), look(5, V(-.6, -1.55, 10.6), S, -.75),
    { pos: AT[6].clone().add(V(0, tall ? .8 : 0, 9.5)), to: AT[6].clone().add(V(words ? -1.4 : 0, tall ? 3.9 : 4.1, 0)), fov: 60 },
    look(7, V(1.7, -1.6, 10.8), S, -.65),
    { pos: AT[8].clone().add(V(0, 1.25, tall ? 17 : 16)), to: AT[8].clone().add(V(0, tall ? 1.4 : 2.0, 0)), fov: 46 },
  ];
  // the seven over the horizon, placed on the screen: an arc, or a small constellation on a tall one
  const at8 = STOPS[8], cam = new THREE.PerspectiveCamera(at8.fov, asp, .1, 100); cam.position.copy(at8.pos); cam.lookAt(at8.to); cam.updateMatrixWorld();
  const spot = (x: number, y: number) => { const r = V(x * 2 - 1, 1 - y * 2, .5).unproject(cam).sub(at8.pos); return r.multiplyScalar((AT[8].z - at8.pos.z) / r.z).add(at8.pos); };
  const TALL = [[.29, .175], [.71, .175], [.19, .28], [.5, .28], [.81, .28], [.31, .392], [.69, .392]], w = 16 * hv * asp;
  for (let k = 0; k < 7; k++) {
    const x = (k - 3) / 3, q = tall ? spot(TALL[k][0], TALL[k][1]) : spot(.5 + x * .385, .378 + x * x * .02 - (k % 2 ? .02 : 0));
    const size = (tall ? w * .064 : Math.min(w * .052, .46)) * [1.1, .95, 1, 1.05, .95, 1, 1.2][k];
    SPOTS[k].set(q.x, q.y, q.z, size); slots.uSpots.value[k].set(q.x - AT[8].x, q.y, 0, size);
  }
  ATLAS.copy(tall ? spot(.5, .105) : spot(.865, .155));
}
compose();

const legs = FORMS.map((A, i) => {
  const l = swarm.leg(A, i < LAST - 1 ? [FORMS[i + 1]] : seven);
  l.u.uOA.value.copy(AT[i]); l.u.uOB.value.copy(AT[i + 1]); l.u.uGA.value = GAIN[i]; l.u.uGB.value = GAIN[i + 1];
  return l;
});

// ------------------------------------------------------------------ what the forms are made of
async function name() { // the letters as places: where there is ink
  const w = 4096, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  await Promise.race([document.fonts.load('400 100px "Instrument Serif"', 'HORIZONTES'), new Promise(r => setTimeout(r, 2500))]);
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff';
  const word = [...'HORIZONTES'], gap = .25;
  g.font = '400 100px "Instrument Serif", Georgia, serif';
  const wide = word.reduce((s, ch) => s + g.measureText(ch).width, 0) + gap * 100 * (word.length - 1), size = 100 * (w - 40) / wide;
  g.font = `400 ${size}px "Instrument Serif", Georgia, serif`;
  let x = 20; for (const ch of word) { g.fillText(ch, x, h - 40); x += g.measureText(ch).width + gap * size; }
  const px = g.getImageData(0, 0, w, h).data, ink: number[] = [];
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 127) ink.push(i);
  const n = LETTERS * LETTERS, out = new Float32Array(n * 4);
  let e = 0x2545f491; const next = () => { e ^= e << 13; e ^= e >>> 17; e ^= e << 5; return (e >>> 0) / 4294967296; };
  for (let i = 0; i < n; i++) {
    const k = ink[Math.floor(next() * ink.length)];
    out[i * 4] = ((k % w) + next()) / w * 2 - 1; out[i * 4 + 1] = (h - 40 - Math.floor(k / w) + next()) / w * 2;
  }
  const t = new THREE.DataTexture(out, LETTERS, LETTERS, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true; slots.uLetters.value = t;
}
async function materials() {
  await Promise.all([
    name(),
    new THREE.TextureLoader().loadAsync(earth).then(t => { t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; slots.uEarth.value = t; }),
    bake(renderer, HEART_SDF, [V(-1.1, -1.05, -.8), V(1.1, 1.8, .8)], HEART).then(b => { slots.uHeartP.value = b.pos; slots.uHeartN.value = b.nor; }),
  ]);
}

// ------------------------------------------------------------------ scroll and input
const track = $('#track');
let segH = 1;
function layout() { segH = innerHeight * 1.5; track.style.height = `${innerHeight + LAST * segH}px`; }
let pTarget = 0, p = 0, idle = 0;
const clampP = (v: number) => Math.min(Math.max(v, 0), LAST);
addEventListener('scroll', () => { pTarget = clampP(scrollY / segH); idle = 0; }, { passive: true });
/**
 * Every click and every key travels the same way, longer and higher the further it goes. To the next stop, low
 * over the water (or under it); further, one single flight over the sea, with all the pieces lit below.
 */
interface Flight { a: number; b: number; t: number; time: number }
let flight: Flight | null = null, next = -1; // (next: where to go as soon as it gets where it is going)
const go = (k: number) => {
  if (dive) return;
  play(false); k = clampP(k);
  if (flight) { next = k === flight.b ? -1 : k; return; }
  const from = Math.round(p);
  if (k === from || (reduced && Math.abs(k - from) < 2)) { next = -1; scrollTo({ top: k * segH, behavior: reduced ? 'auto' : 'smooth' }); return; }
  if (reduced) { veiled = true; veil.classList.add('on'); setTimeout(() => { p = pTarget = k; scrollTo(0, k * segH); veiled = false; veil.classList.remove('on'); }, 450); return; }
  next = k; pTarget = from; scrollTo(0, from * segH);
};
/** With the camera (almost) at a stop, the flight that was asked for begins. */
function depart() {
  if (next < 0 || flight || Math.abs(p - Math.round(p)) > .05) return;
  const a = Math.round(p), b = next; next = -1;
  if (a === b) return;
  flight = { a, b, t: 0, time: 1.95 + .32 * Math.abs(b - a) + (a === 6 || b === 6 ? .45 : 0) }; pTarget = b; scrollTo(0, b * segH);
}
/** How far along, for a moment of the flight (0 … 1). */
const glide = (t: number) => { t = Math.min(Math.max(t, 0), 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const low = (x: Flight | null) => !!x && Math.abs(x.b - x.a) < 2;
/** Where on the journey it is. (From one stop to the next the way itself already leaves and arrives softly.) */
const along = (x: Flight) => { const t = Math.min(Math.max(x.t, 0), 1); return x.a + (x.b - x.a) * (low(x) ? (x.a === 6 || x.b === 6 ? t : t + .07 * Math.sin(2 * Math.PI * t)) : glide(t)); };
document.querySelectorAll<HTMLElement>('[data-go]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); go(+el.dataset.go!); }));

let arrival = capture ? 1 : -1; // -1 loading, 0..1 the light becoming the name, 1 done
// Before it opens, one light waits on the sea: it breathes, leaves a ring with every breath and leans towards the hand.
// Touching it opens everything (and is the gesture the sound needs). Scrolling opens it too, and so does time: nobody is stopped.
const rings = $('#rings');
let waiting = 0, opened = 0, still = 0, warm = 0, spark = 0, ring = .9, handed = false;
const OPENED = 'horizontes:abierta'; // (once a visit)
const switchLang = () => { applyLang(lang === 'en' ? 'es' : 'en'); };
$('#lang').addEventListener('click', switchLang);
const soundBtn = $('#sound');
const showSound = (on: boolean) => { soundBtn.classList.toggle('is-on', on); soundBtn.setAttribute('aria-pressed', String(on)); };
// What you chose about the sound is remembered, here and for the pieces (they share this place).
const CHOICE = 'horizontes:sonido';
const chosen = () => { try { return localStorage.getItem(CHOICE); } catch { return null; } };
const toggleSound = async () => {
  showSound(!sound.on); try { localStorage.setItem(CHOICE, sound.on ? 'off' : 'on'); } catch { /* storage may be blocked */ }
  await sound.toggle();
};
// The first click, tap or key brings the sound up, slowly. (Scrolling does not count for a browser.)
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
function wake(e: Event) {
  if (chosen() === 'off' || sound.suena) return GESTURES.forEach(g => removeEventListener(g, wake, true));
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  const k = e as KeyboardEvent, on = e.target instanceof Element ? e.target : null;
  if (e.type === 'keydown' && (k.altKey || k.ctrlKey || k.metaKey || ['Tab', 'Escape', 'Shift', 's', 'S'].includes(k.key))) return;
  if (on?.closest('#sound, a[href^="http"]:not([data-dive])')) return; // (its own button; or leaving)
  showSound(true); void sound.despertar();
}
if (!capture) GESTURES.forEach(g => addEventListener(g, wake, { capture: true, passive: true }));
soundBtn.addEventListener('click', () => void toggleSound());
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ((arrival < 1 && k !== 's') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (!e.repeat && k === 'a') return play(!auto);
  if (!e.repeat && k === 's') return void toggleSound();
  if (!e.repeat && k === 'l') return switchLang();
  if (e.key === ' ' && (e.target as HTMLElement).closest('a, button')) return;
  const by = ['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(e.key) ? 1 : ['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key) ? -1 : 0;
  if (by) { e.preventDefault(); if (!(e.repeat && flight)) go((next < 0 ? Math.round(pTarget) : next) + by); } // one key, one stop
});

// autoplay: it travels by itself, holding at each stop long enough to read it, and ends with the seven
const HOLD = 6.5, FLY = 6; // seconds at a stop, and from one to the next
const playBtn = $('#play'), veil = $('#veil');
let auto: { k: number; wait: number; s: number; y: number } | null = null, veiled = false;
function play(on: boolean) {
  if (on === !!auto || (on && dive)) return;
  auto = on ? { k: Math.round(pTarget), wait: 1.4, s: 0, y: scrollY } : null;
  playBtn.classList.toggle('is-on', on); playBtn.setAttribute('aria-pressed', String(on));
  if (!on || auto!.k < LAST) return;
  veiled = true; veil.classList.add('on'); // from the end it starts over, under a short fade
  setTimeout(() => {
    veiled = false; veil.classList.remove('on');
    if (!auto) return;
    p = pTarget = 0; auto = { k: 0, wait: 3, s: 0, y: 0 }; scrollTo(0, 0);
  }, 750);
}
playBtn.addEventListener('click', () => play(!auto));
addEventListener('wheel', () => play(false), { passive: true });
addEventListener('touchmove', () => play(false), { passive: true });
function autoplay(dt: number) {
  if (!auto || veiled) return;
  if (Math.abs(scrollY - auto.y) > 4) return play(false); // the reader took over (keys, the scrollbar…)
  if (auto.wait > 0) auto.wait -= dt;
  else if ((auto.s += dt / FLY) >= 1) { auto.k++; auto.s = 0; auto.wait = HOLD; }
  pTarget = auto.k + auto.s;
  auto.y = Math.round(pTarget * segH); scrollTo(0, auto.y);
  if (auto.k === LAST) play(false);
}

// the hand
const at = new THREE.Vector2(.5, .5), atS = new THREE.Vector2(), ray = new THREE.Vector3();
let moved = -99, pressed = 0, hold = 0, burst = 0, lastDrop = 0;
/** Where the pointer touches the water, if it does. */
function onSea(): THREE.Vector3 | null {
  ray.set(at.x * 2 - 1, at.y * 2 - 1, .5).unproject(camera).sub(camera.position).normalize();
  if (ray.y * camera.position.y >= -.004) return null;
  const t = -camera.position.y / ray.y;
  return t < 60 ? ray.multiplyScalar(t).add(camera.position) : null;
}
const point = (e: PointerEvent) => at.set(e.clientX / innerWidth, 1 - e.clientY / innerHeight);
addEventListener('pointermove', e => {
  point(e); handed = true; moved = elapsed;
  const now = performance.now(), s = now - lastDrop > 45 ? onSea() : null;
  if (s) { lastDrop = now; hand.drop(s.x, s.z, .020, .34); }
}, { passive: true });
addEventListener('pointerdown', e => {
  point(e); pressed = performance.now();
  if ((e.target as HTMLElement).closest('a, button')) return;
  hold = 1; const s = onSea();
  if (s) { hand.drop(s.x, s.z, -.26, .46); strike(at.x); }
}, { passive: true });
const release = () => { if (hold && performance.now() - pressed > 160) burst = Math.min((performance.now() - pressed) / 1200, 1); hold = 0; };
addEventListener('pointerup', release); addEventListener('pointercancel', () => { hold = 0; });

// going in: everything falls into one light, and the piece begins with it
let dive: { t: number; href: string; gone: boolean } | null = null;
document.querySelectorAll<HTMLAnchorElement>('[data-dive]').forEach(a => {
  a.addEventListener('pointerenter', () => { if (document.head.querySelector(`link[href="${a.href}"]`)) return; const l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.href; document.head.append(l); });
  a.addEventListener('click', e => {
    if (reduced || e.metaKey || e.ctrlKey || e.shiftKey) return; // let the browser handle it
    e.preventDefault();
    if (dive) return;
    play(false); dive = { t: 0, href: a.href, gone: false }; body.classList.add('diving');
  });
});
addEventListener('pageshow', e => { if (e.persisted) { dive = null; body.classList.remove('diving'); sound.atenuar(1, 1.2); } });

// the pieces already seen to their end leave a mark in this browser (each writes it): here they show it
const KEYS = ['espacio', 'tiempo', 'destino', 'infinito', 'mente', 'abismo', 'vida'];
const labels = [...document.querySelectorAll<HTMLElement>('.lbl')];
try { const seen = JSON.parse(localStorage.getItem('horizontes:luz') ?? '{}'); KEYS.forEach((k, i) => labels[i].classList.toggle('seen', k in seen)); } catch { /* storage may be blocked */ }

// ------------------------------------------------------------------ interface
const panels = [...document.querySelectorAll<HTMLElement>('.panel')], railBtns = [...document.querySelectorAll<HTMLElement>('.rail button')];
const shade = $('#shade'), railFill = $('#rail-fill'), hud = $('.hud');
const ACCENT = ['ink', 'pot', 'time', 'civ', 'inf', 'men', 'abi', 'vid', 'ink'];
let active = -2, over = -1;
labels.forEach((el, k) => { el.addEventListener('pointerenter', () => { over = k; }); el.addEventListener('pointerleave', () => { over = -1; }); });
const grow = new Float32Array(8);
const ss = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function interfaceAt() {
  const a = arrival < 1 ? -1 : flight ? (flight.t > (low(flight) ? .74 : .86) ? flight.b : -1) : Math.abs(p - Math.round(p)) < .24 ? Math.round(p) : -1;
  if (a !== active) {
    active = a;
    panels.forEach(el => el.classList.toggle('on', +el.dataset.stop! === a));
    shade.classList.toggle('on', a > 0 && a !== LAST);
    body.classList.toggle('map', a === LAST); body.classList.toggle('home', a === 0);
    railBtns.forEach(b => b.classList.toggle('on', +b.dataset.go! === (flight ? flight.b : a)));
    if (a >= 0) hud.style.setProperty('--accent', `var(--${ACCENT[a]})`); // a lit control takes the colour of the stop
  }
  railFill.style.transform = `scaleX(${Math.min(Math.max(p / LAST, 0), 1)})`;
  if (p < LAST - .7) return;
  labels.forEach((el, k) => {
    const s = SPOTS[k], q = ray.set(k < 7 ? s.x : ATLAS.x, k < 7 ? s.y : ATLAS.y, k < 7 ? s.z : ATLAS.z).project(camera);
    const r = k < 7 ? s.w * (k < 1 ? 2.2 : 2.9) / (camera.position.z - s.z) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * innerHeight / 2 : 16;
    el.style.transform = `translate(-50%, 0) translate(${((q.x * .5 + .5) * innerWidth).toFixed(1)}px, ${((-q.y * .5 + .5) * innerHeight + r).toFixed(1)}px)`;
    el.style.setProperty('--r', `${r.toFixed(1)}px`);
  });
}

// ------------------------------------------------------------------ loop
const pos = V(0, 0, 0), to = V(0, 0, 0), eye = V(0, 0, 0), aim = V(0, 0, 0), focus = V(0, 0, 0), tmp = V(0, 0, 0), right = V(0, 0, 0), UP = V(0, 1, 0);
/** Tiempo's clock: it lets the drop go, stops at the crown, and goes back. For a moment of its round: how long the drop has been falling, and how fast time passes (−1 … 1). */
const ROUND = 15.8;
function splash(t: number): [number, number] {
  const x = ((t % ROUND) + ROUND) % ROUND, held = 1.76 + .012 * Math.min(Math.max(x - 4.75, 0), 4.55);
  const fall = Math.max(x - 3.2, 0), s = fall < 1.5 ? fall : held - .26 * Math.exp(-(fall - 1.5) / .26);
  const rate = 1 - .97 * ss(4.5, 5.1, x) - 1.03 * ss(9.2, 10.1, x) + 2 * ss(12.6, 13.6, x);
  return [x < 9.3 ? s : held * (1 - ss(9.3, 13.4, x)), rate];
}
/** Its ruler keeps the same time: before, the blow that begins everything, and up to today, where it stops. (On the ruler each step is ten times the one before: today is not even half way.) */
const clock = $('#clock'), hand2 = $('#clock b'); let told = '';
function tell(fall: number) {
  const u = Math.min(Math.max((fall - .86) / .82, 0), 1), e = Math.round(-43 + 60.6 * u), es = lang !== 'en', power = (n: number) => `10<sup>${String(n).replace('-', '−')}</sup>`;
  clock.style.setProperty('--at', (.403 * u).toFixed(4));
  const say = fall < .84 ? (es ? 'antes' : 'before') : u < .35 ? 'Big Bang' : u >= 1 ? (es ? 'hoy' : 'today') : e === 0 ? '1 s' : e < 8 ? `${power(e)} s` : `${power(e - 7)} ${es ? 'años' : 'years'}`;
  if (say !== told) { told = say; hand2.innerHTML = say; }
}
/** Abismo's ruler counts the pressure on the way down, and stays at the bottom. */
const press = $('#press'), heavy = $('#press span:last-child'); let sunk = -1, atm = 1095;
function weigh(t: number) {
  if (active !== 6) { sunk = -1; return; }
  if (sunk < 0) sunk = t;
  const u = reduced || capture ? 1 : 1 - Math.pow(1 - Math.min(Math.max((t - sunk) / 2.6, 0), 1), 3), n = Math.round(1 + 1094 * u);
  if (n === atm) return;
  atm = n; press.style.setProperty('--at', u.toFixed(4)); heavy.textContent = `${n > 999 ? '1 ' + String(n - 1000).padStart(3, '0') : n} atm`;
}
/** A smooth way through some heights: [when, how high, how fast there], in order. */
function way(keys: number[][], x: number) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let k = 1; k < keys.length; k++) {
    const [a, ya, ma] = keys[k - 1], [b, yb, mb] = keys[k]; if (x > b) continue;
    const d = b - a, t = (x - a) / d, q = t * t, c = q * t;
    return (2 * c - 3 * q + 1) * ya + (c - 2 * q + t) * d * ma + (3 * q - 2 * c) * yb + (c - q) * d * mb;
  }
  return keys[keys.length - 1][1];
}
/**
 * Going into the sea: one dive. The camera goes on ahead, comes down and lifts its eyes to the light it is leaving, all at
 * once and without a stop; the line of the water climbs over the glass on the way. (g: 0 at the stop outside, 1 at the
 * bottom; from the air it is the last part of the flight. Coming out is the same way back.)
 */
function sink(out: Stop, deep: Stop, g: number, top: number) {
  const air = top > 0, a = air ? .58 : .37, m = air ? -16.5 : -4.8;
  pos.lerpVectors(out.pos, deep.pos, air ? glide(g / .97) : ss(0, 1, g));
  pos.y = way(air ? [[0, out.pos.y, 0], [.32, top, 0], [a, 0, m], [1, deep.pos.y, 0]] : [[0, out.pos.y, 0], [a, 0, m], [1, deep.pos.y, 0]], g);
  slots.uFall.value = reduced ? 0 : .75 * Math.min(Math.max(1 - pos.y / deep.pos.y, 0), 1); // (what floats there goes by, upwards: that is what tells how far down it is)
  const d0 = tmp.subVectors(out.to, out.pos).length(), p0 = tmp.y / d0; to.copy(tmp).setY(0).normalize();
  const d1 = tmp.subVectors(deep.to, deep.pos).length(), p1 = tmp.y / d1; to.lerp(tmp.setY(0).normalize(), ss(0, 1, g)).normalize();
  const pitch = air ? way([[0, p0, 0], [.32, -.2, 0], [1, p1, 0]], g) : mix(p0, p1, ss(.12, 1, g));
  to.setY(pitch).normalize().multiplyScalar(mix(d0, d1, ss(0, 1, g))).add(pos);
  sea.u.uGlass.value = air ? mix(.11, .60, ss(.34, .46, g)) : .42;
}
let wasY = 1, crossed = -99, wentDown = true;

/** What each of the others does by itself, from the moment one comes near (s): nobody has to touch anything for something to happen. */
const since = [0, 0, 0, 0, 0, 0, 0, 0, 0];
function idling(t: number) {
  if (reduced) return;
  // Destino: the flower closes over its star, and opens letting its light go
  const here = Math.max(t - since[3] - 1.4, 0); let x = here % 15; const flower = x < 7.6 ? ss(3.2, 6.8, x) : 1 - ss(7.6, 11, x);
  slots.uFlower.value.set(flower, x > 8.2 ? x - 8.2 : here > 15 ? x + 6.8 : 99);
  // Infinito: it goes on dividing, and lets go
  x = (t - since[4]) % 18.5; slots.uTree.value.set(6.6 + 5.9 * ss(-1, 9.5, x), x > 12.2 ? x - 12.2 : -1);
}
/** Mente: when nobody moves, it looks around, blinks, and its pupil breathes. */
const LOOKS = [[0, 0], [.46, .10], [.40, -.08], [0, 0], [-.48, .06], [-.30, .24], [0, 0], [0, 0], [.22, .26], [-.42, -.10]];
function blink(t: number) {
  if (reduced) return 0;
  const x = ((t - since[5]) % 13 + 13) % 13; let b = 0;
  for (const at of [5.4, 9.2, 9.95]) b = Math.max(b, ss(at, at + .17, x) * (1 - ss(at + .20, at + .62, x)));
  return b;
}
let round0 = 0, seaT = 0, rate = 1, fell = false;
const gaze = new THREE.Vector4(), tmpGaze = new THREE.Vector4(), rotation = new THREE.Matrix4(), hue = new THREE.Color();
const you: Light = { p: V(0, 0, 0), r: .035, c: [.3, 1, .78] }, other: Light = { p: V(0, 0, 0), r: .042, c: [1, .5, .56] }, sun: Light = { p: V(0, 0, 0), r: .16, c: [1.6, 1.2, .8] }, star: Light = { p: V(0, 0, 0), r: .03, c: [1, .8, .45] };
let share = 1, taps = 5, W = 0, H = 0;

function resize() {
  W = innerWidth; H = innerHeight; camera.aspect = W / H;
  film.size(W, H, dpr); mirror.setSize(Math.round(W * dpr / 2), Math.round(H * dpr / 2));
  sea.u.uRes.value.set(W * dpr, H * dpr); swarm.u.uAspect.value = lights.u.uAspect.value = W / H; lights.u.uMin.value = 2.2 / H;
  compose(); layout();
  if (auto) { auto.y = Math.round(pTarget * segH); scrollTo(0, auto.y); } else if (!capture) scrollTo(0, pTarget * segH);
}
let wasW = innerWidth;
addEventListener('resize', () => { if (small && innerWidth === wasW) return; wasW = innerWidth; resize(); }); // (a phone's address bar comes and goes: not a resize)

/** The pieces seen from the air, each standing in its place: how much of each there is, and which of the clouds draws it. */
const glow = new Float32Array(9), part = new Float32Array(8).fill(1);
const some = (k: number) => legs.forEach((l, n) => { if (l.points.visible) l.range(share * part[n] * k); });
function shine({ a, b, t }: Flight) {
  const lo = Math.min(a, b), hi = Math.max(a, b), left = 1 - ss(.70, .96, t);
  glow.fill(0);
  for (let k = lo; k <= hi; k++) {
    const end = k === a || k === b, d = pos.z - AT[k].z; // (how far ahead)
    if ((k === 6 && !end) || d < -6) continue; // Abismo is not seen from above
    const g = k === a ? left : k === b ? ss(.10, .55, t) : ss(.04, .26, t) * left * ss(170, 80, d);
    if (g <= 0) continue;
    glow[k] = g;
    const after = hi === LAST && k > 5, n = after ? k - 1 : k, l = legs[n]; // (every cloud holds two neighbours: one of them each)
    part[n] = end ? mix(.34, 1, k === a ? ss(.35, 0, t) : ss(.62, 1, t)) : .24;
    l.points.visible = true; l.u.uW.value = after ? 1 : 0; (after ? l.u.uGB : l.u.uGA).value = GAIN[k] * g / part[n];
  }
}

/** Everything that depends only on when (t) and where (p): the same instant always gives the same picture. */
function draw(t: number, dt: number) {
  const fly = low(flight) ? null : flight, i = fly ? fly.a : Math.min(Math.floor(p), LAST - 1), j = fly ? fly.b : i + 1, f = fly ? fly.t : p - i, A = STOPS[i], B = STOPS[j], leg = legs[Math.min(i, LAST - 1)];
  // The light leaves first; the camera, with its weight, goes after it.
  const w = fly ? glide(f * 1.12) : ss(.10, .80, f), e = fly ? glide(f) : ss(.12, .92, f), v = 4 * e * (1 - e);
  const span = Math.abs(j - i), lift = fly ? ss(0, .36, f) * ss(1, .64, f) : 0, high = 5.6 + .8 * span;
  pos.lerpVectors(A.pos, B.pos, e); to.lerpVectors(A.to, B.to, ss(.08, .88, f));
  const under = !fly && (i === 5 || i === 6);
  const wet = i === 6 || j === 6; sea.u.uGlass.value = .11; slots.uFall.value = 0;
  if (wet) sink(i === 6 ? B : A, i === 6 ? A : B, i === 6 ? 1 - f : f, fly ? high : 0);
  else if (fly) { // up, straight over the sea and down, always facing the horizon: it never turns
    const k = ss(.05, .95, f), far = mix(A.pos.distanceTo(A.to), B.pos.distanceTo(B.to), k);
    pos.y += high * lift;
    to.subVectors(A.to, A.pos).normalize().multiplyScalar(1 - k).add(tmp.subVectors(B.to, B.pos).normalize().multiplyScalar(k));
    to.y -= (.15 + .012 * span) * lift; to.normalize().multiplyScalar(far).add(pos);
  } else {
  if (!under) pos.y = mix(pos.y, Math.max(.75, pos.y * .55), v * .8); // low over the water
  pos.x += Math.sin(e * Math.PI) * (i % 2 ? -1.6 : 1.6) * (under ? .3 : 1);
  }
  let fov = mix(A.fov, B.fov, e) + (reduced || wet ? 0 : 9 * v);
  if (arrival < 1) { const k = 1 - ss(.25, 1, Math.max(arrival, 0)); pos.z += 2.6 * k; pos.y += .25 * k; }
  atS.lerp(tmp.set(at.x * 2 - 1, at.y * 2 - 1, 0) as unknown as THREE.Vector2, 1 - Math.exp(-dt * 2.2));
  tmp.subVectors(to, pos); const D = tmp.length(); right.crossVectors(tmp.normalize(), UP).normalize();
  const sway = reduced ? 0 : 1;
  pos.addScaledVector(right, (atS.x * .055 + .012 * Math.sin(t * .23)) * D * sway); pos.y += (atS.y * .028 + .006 * Math.sin(t * .31)) * D * sway * Math.min(Math.abs(pos.y), 1);
  if (fly ? i !== 6 && j !== 6 : p < 5.05 || p > 6.95) pos.y = Math.max(pos.y, .15);
  if (dive) fov += 10 * ss(0, 1, dive.t);
  camera.position.copy(pos);
  camera.up.copy(UP).applyAxisAngle(tmp.subVectors(to, pos).normalize(), reduced ? 0 : (fly ? 0 : v * (i % 2 ? .025 : -.025)) - atS.x * .008);
  camera.fov = fov; camera.lookAt(to); camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  // The moment it goes through the water: rings where it went in, air dragged down with it, water on the glass.
  if (pos.y < 0 !== wasY < 0) {
    crossed = t; wentDown = pos.y < 0; camera.getWorldDirection(tmp); bubbles.u.uAt.value.set(pos.x + tmp.x * 1.4, 0, pos.z + tmp.z * 1.4);
    if (arrival === 1 && !capture) { hand.drop(pos.x + tmp.x * 2, pos.z + tmp.z * 2, -.3, .5); }
  }
  wasY = pos.y;
  const ago = Math.max(t - crossed, 0); bubbles.u.uK.value = wentDown ? ago : 99;
  film.wet.value = reduced ? 0 : ss(0, .10, ago) * (wentDown ? .07 * (1 - ss(.12, .8, ago)) : .12 * (1 - ss(.1, 1.1, ago)));
  ears.under = ss(.2, -.5, pos.y);

  focus.lerpVectors(AT[i], AT[j], w);
  const depth = ss(.5, -.9, pos.y / sea.u.uGlass.value), tall = W / H < .95, K = tall ? .72 : 1;
  legs.forEach((l, k) => { l.points.visible = !fly && k === i; part[k] = 1; l.u.uGA.value = GAIN[k]; l.u.uGB.value = GAIN[k + 1]; });
  if (fly) shine(fly); else leg.u.uW.value = w <= .0005 ? 0 : w >= .9995 ? 1 : w;
  if (i === 0 || j === 0) legs[0].u.uQA.value.set(Math.max(arrival, 0), halfName, 0, 0);
  // the eye follows whoever is there
  const near = Math.hypot((at.x - (W > H ? .66 : .5)) * W / H, at.y - .58);
  const alone = reduced ? 0 : ss(2.2, 3, t - moved), look = LOOKS[Math.max(Math.floor((t - since[5]) / 1.9), 0) % LOOKS.length];
  gaze.lerp(tmpGaze.set(mix((at.x * 2 - 1.28) * .42 + .05 * Math.sin(t * .4), look[0], alone), mix((at.y - .5) * .42, look[1], alone),
    reduced ? 0 : mix(ss(.55, .05, near), .42 + .42 * Math.sin((t - since[5]) * .55), alone), 0), 1 - Math.exp(-dt * mix(3.2, 7, alone)));
  gaze.w = blink(t); idling(t);
  swarm.u.uGaze.value.copy(gaze);
  for (let k = 0; k < 7; k++) { grow[k] += ((over === k ? 1.22 : 1) - grow[k]) * (1 - Math.exp(-dt * 7)); slots.uSpots.value[k].w = SPOTS[k].w * (grow[k] || 1); }

  const u = swarm.u;
  u.uT.value = t; u.uCam.value.copy(pos); u.uUnder.value = depth; u.uPx.value = bubbles.u.uPx.value = dpr; u.tField.value = hand.field;
  u.uFocal.value = H * dpr / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  bubbles.u.uFocal.value = u.uFocal.value;
  // The same light whatever the number of points, the size of the window or its density.
  const light = 420000 / (COUNT * share) * K * .62;
  const pull = dive ? ss(0, .82, dive.t) : 0;
  for (const l of legs) l.u.uPull.value = 0;
  leg.u.uPull.value = pull; leg.u.uPullTo.value.copy(you.p);

  const now = splash(t - round0)[0], tide = (t / 9) % 1, crown = reduced ? 1.79 : 1.79 - .56 * ss(.30, .52, tide) * (1 - ss(.56, .90, tide)), fall = fly ? mix(i === LAST ? crown : now, j === LAST ? crown : now, ss(.1, .7, f)) : i === LAST - 1 ? crown : now; // (small among the others, it is always the crown: time only takes it back a little, and lets it rise again)
  slots.uSplash.value.set(fall, seaT);

  // Abismo: two small lights in the middle of the great one, going slowly round each other, never far
  const turn = t * .21, gap = .48 + .26 * Math.cos(t * .24), heart = V((tall ? 0 : .35) + .30 * Math.sin(t * .11), (tall ? 4.6 : 3.0) + .22 * Math.sin(t * .17), 1.5);
  // …and they call each other: one lights up, its light goes through the water to the other, and the other answers
  const said = t % 8, heard = said - 1.5; slots.uCall.value.set(said, heard < 0 ? heard + 8 : heard);
  const voice = (x: number) => reduced ? 0 : ss(0, .35, x) * (1 - ss(.35, 2.4, x)), calls = [voice(slots.uCall.value.x), voice(slots.uCall.value.y)], deepHere = ss(1, .5, Math.abs(p - 6));
  // They play: both wander along the same way, a little apart, and take turns at going ahead; now and then they meet and go round each other.
  const wide = tall ? .55 : 1, stray = (s: number) => V(wide * (.78 * Math.sin(s * .46) + .24 * Math.sin(s * .97 + 1)), .40 * Math.sin(s * .63 + .5) + .15 * Math.sin(s * 1.13), .26 * Math.sin(s * .37));
  const ahead = 1.35 * Math.sin(t * .27), round = t * .62; slots.uPairAt.value.copy(heart);
  slots.uPair.value.forEach((v, k) => reduced ? v.set(Math.cos(turn + k * Math.PI) * gap, Math.sin(turn + k * Math.PI) * gap * .55, Math.sin(turn * .7 + k * Math.PI) * .3).add(heart)
    : v.copy(stray(t + (k ? -ahead : ahead))).add(tmp.set(Math.cos(round + k * Math.PI) * .20, Math.sin(round + k * Math.PI) * .17, 0)).add(heart));

  // the lights: you go ahead of the swarm all the way; at the bottom there is someone else
  const inside = [V(0, .55, .4), V(0, 0, 0), V(0, Math.max(.95 - 4.5 * fall * fall, -1.62), 0), V(0, 0, 0), V(0, .1, .1), V(0, 0, .4), slots.uPair.value[0].clone(), V(-.05, -.4, .7), V(0, .6, 3)];
  tmp.copy(AT[i]).add(inside[i]); you.p.copy(AT[j]).add(inside[j]).sub(tmp).multiplyScalar(fly ? glide(f * 1.12) : ss(.05, .74, f)).add(tmp);
  if (fly) you.p.y += high * .5 * lift; else if (!under) you.p.y += Math.sin(Math.PI * ss(.05, .74, f)) * .5;
  const breath = .86 + .14 * Math.sin(1.5 * t), born = arrival < 1 ? 1 - ss(.30, .55, Math.max(arrival, 0)) : 0;
  const shown = [born, .25, .8, 0, .7, .85, 1, .5, .9], lit = mix(shown[i], shown[j], f);
  const flying = 4 * f * (1 - f), b = Math.max(lit, flying * .9) * breath * (1 - ss(.9, 1, pull)) + pull * 1.6;
  if (arrival < 1) {
    you.p.set(0, .012, 0);
    const q = tmp.copy(you.p).project(camera), dx = (at.x * 2 - 1 - q.x) * W / H, dy = at.y * 2 - 1 - q.y;
    warm += ((waiting > 0 && handed ? ss(.75, .06, Math.hypot(dx, dy)) : 0) - warm) * (1 - Math.exp(-dt * 4));
    still += ((waiting > 0 ? 1 : still) - still) * (1 - Math.exp(-dt * 1.1)); spark *= Math.exp(-dt * 1.6);
    you.p.x += Math.min(Math.max(dx, -1), 1) * .16 * warm; you.p.y += Math.max(dy, 0) * .10 * warm;
    body.classList.toggle('near', waiting > 0 && warm > .45);
    if (waiting > 0) rings.style.transform = `translate(${((q.x * .5 + .5) * innerWidth).toFixed(1)}px, ${((-q.y * .5 + .5) * innerHeight + 3).toFixed(1)}px)`;
  }
  if (dive) { camera.getWorldDirection(tmp); you.p.lerp(tmp.multiplyScalar(9).add(pos), ss(0, .7, dive.t)); }
  const lively = arrival < 1 ? 1 + 1.1 * still * (1 - ss(0, .3, Math.max(arrival, 0))) + .9 * warm + 1.6 * spark : 1;
  you.c = [.3 * b * lively, 1 * b * lively, .78 * b * lively]; you.r = .03 + .02 * pull + .012 * ss(1, .6, Math.abs(p - 6)) + (arrival < 1 ? .020 * still * (1 - ss(0, .3, Math.max(arrival, 0))) + .012 * warm + .02 * spark : 0);
  you.r += .012 * deepHere * (1 + calls[0]); you.c = you.c.map(x => x * (1 + 1.1 * calls[0] * deepHere)) as Light['c'];
  const list: Light[] = [you];
  if (fly ? i === 6 || j === 6 : i === 5 || i === 6) { const o = j === 6 ? ss(.6, 1, f) : ss(.16, .02, f); /* (out before the camera goes by it) */ other.p.copy(AT[6]).add(slots.uPair.value[1]); other.r = .054 + .014 * calls[1]; { const l = o * breath * (1.1 + 1.2 * calls[1]); other.c = [l, .5 * l, .56 * l]; } list.push(other); }
  if (fly ? glow[3] > 0 : i === 2 || i === 3) { const o = fly ? glow[3] : i === 2 ? ss(.55, 1, f) : ss(.45, 0, f); sun.p.copy(AT[3]); sun.p.y += .95 * slots.uFlower.value.x; sun.c = [1.3 * o, 1.0 * o, .66 * o]; list.push(sun); }
  if (j === LAST || i === LAST) { const o = j === LAST ? ss(.7, 1, f) : ss(.3, 0, f); star.p.copy(ATLAS); star.c = [o, .8 * o, .45 * o]; list.push(star); }
  if (dive) for (const l of list.slice(1)) l.c = l.c.map(x => x * (1 - pull)) as Light['c'];
  lights.set(list); lights.u.uUnder.value = depth;

  const s = sea.u;
  s.uCam.value.copy(pos); s.uT.value = seaT; s.uFocal.value = u.uFocal.value; s.uFocus.value.copy(focus); s.uTaps.value = taps;
  s.uInv.value.multiplyMatrices(rotation.extractRotation(camera.matrixWorld), camera.projectionMatrixInverse);
  s.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  s.tWaves.value = hand.waves; s.uWaves.value.set(hand.center.x, hand.center.y, hand.side);
  hue.lerpColors(HUE[i], HUE[j], e); s.uGlow.value.set(hue.r, hue.g, hue.b);
  s.uLine.value = mix(LINE[i], LINE[j], e) * (arrival < 1 ? ss(.12, .7, Math.max(arrival, 0)) : 1); s.uDawn.value = mix(DAWN[i], DAWN[j], e);
  s.uShow.value = (arrival < 1 ? Math.max(ss(.05, .6, Math.max(arrival, 0)), .6 * still) : 1) * (1 - ss(.35, .95, pull));

  // what the water sees: the same light, upside down, with a third of the points
  if (pos.y > -.15) {
    sea.mesh.visible = false; bubbles.mesh.visible = false; u.uMirror.value = lights.u.uMirror.value = 1;
    some(.34); u.uGain.value = light / .34; u.uFocal.value /= 2; u.uPx.value = dpr / 2;
    renderer.setRenderTarget(mirror); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
    sea.mesh.visible = bubbles.mesh.visible = true; u.uMirror.value = lights.u.uMirror.value = 0; u.uFocal.value *= 2; u.uPx.value = dpr;
  }
  some(1); u.uGain.value = light;
  film.bloom.strength = mix(BLOOM[i], BLOOM[j], e) * (tall ? .7 : 1) + .7 * pull;
  film.render(t);
  if (Math.abs(p - 2) < .5) tell(fall);
  weigh(t);
  interfaceAt();
}

let before = 0, elapsed = 0, frames = 0, slow = 0, tier = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const raw = (now - before) / 1000, dt = Math.min(Math.max(raw, 0), .05); before = now; elapsed += dt * (reduced ? .25 : 1);
  if (waiting > 0) {
    if ((waiting -= dt) <= 0) open();
    else if ((ring -= dt) <= 0) { ring = 2 * Math.PI / 1.5; hand.drop(0, 0, -.20, .34); }
  } else if (arrival >= 0 && arrival < 1) { arrival = Math.min(arrival + dt / 5.4, 1); if (arrival === 1) arrived(); }
  if (!dive) autoplay(dt);
  const was = p;
  if (flight) {
    flight.t += dt / flight.time * (next < 0 ? 1 : 1.8); p = along(flight); idle = 0;
    if (flight.t >= 1) { p = flight.b; flight = null; }
  } else p += (pTarget - p) * (1 - Math.exp(-dt * (reduced ? 9 : next < 0 ? 2.6 : 6)));
  if (!flight && Math.abs(pTarget - p) < .0004) p = pTarget;
  depart();
  // Left between two stops, it settles on the nearer one.
  idle += dt;
  const rest = Math.abs(pTarget - Math.round(pTarget));
  if (idle > 1.1 && rest > .012 && !auto && !dive && !hold && arrival === 1) { idle = -2; scrollTo({ top: Math.round(pTarget) * segH, behavior: reduced ? 'auto' : 'smooth' }); }
  if (dive) { if (dive.t < .4 && dive.t + dt / 1.9 >= .4) sound.atenuar(0, .3); dive.t += dt / 1.9; if (dive.t >= 1.05 && !dive.gone) { dive.gone = true; location.href = dive.href; } }

  // light that falls while it crosses leaves its rings
  const f = p - Math.floor(p);
  if ((!flight || low(flight)) && f > .15 && f < .8 && Math.abs(p - was) > .0006 && Math.random() < .35 && camera.position.y > 0) hand.drop(focus.x + (Math.random() - .5) * 11, focus.z + (Math.random() - .5) * 9 + 3, .22, .2);
  // near Tiempo, the sea keeps its time: it stops with the crown and goes back with the drop
  if (Math.abs(p - 2) > .85 && Math.abs(p - LAST) > .85 && flight?.a !== 2) { round0 = elapsed; fell = false; }
  for (const k of [3, 4, 5]) if (Math.abs(p - k) > .85 && Math.abs(p - LAST) > .85 && flight?.a !== k) since[k] = elapsed;
  const [falling, pace] = splash(elapsed - round0), hold2 = ss(.45, .12, Math.abs(p - 2));
  rate = mix(1, pace, hold2); ears.held = .8 * hold2 * (1 - ss(.05, .7, Math.abs(pace))); seaT += dt * (reduced ? .25 : 1) * rate;
  if (hold2 > .5 && falling > .84 && !fell && pace > 0) { fell = true; hand.drop(AT[2].x, AT[2].z, -.55, .55); strike(.7); } else if (falling < .5) fell = false;
  hand.update(Math.max(dt, .001), at, W / H, hold, burst, tmp.copy(focus).lerp(camera.position, .55), rate); burst = 0;
  draw(elapsed, dt);
  sound.update({ escena: arrival < .3 ? null : sceneAt(flight ? (flight.t < .45 ? flight.a : flight.b) : p), ritmo: (p - was) / Math.max(dt, .001), tiempo: elapsed });

  // a machine that cannot keep up gets fewer points, then fewer pixels
  if (arrival === 1 && raw < .5 && !document.hidden) {
    frames++; if (raw > 1 / 42) slow++;
    if (frames === 90) { if (slow > 40 && tier < 3) { tier++; if (tier === 1) { share = .55; taps = 3; } else { dpr = Math.max(tier === 2 ? 1 : .75, dpr * .7); share = tier === 2 ? .45 : .3; resize(); } } frames = slow = 0; }
  }
}

function open() {
  waiting = 0; opened = performance.now(); spark = 1; body.classList.remove('near', 'waiting');
  hand.drop(0, 0, -.5, .5); try { sessionStorage.setItem(OPENED, '1'); } catch { /* storage may be blocked */ }
}
function arrived() {
  body.classList.remove('locked'); body.classList.add('ready');
  const k = Number(params.get('stop')); if (k) { p = pTarget = clampP(k); scrollTo(0, p * segH); }
}
history.scrollRestoration = 'manual';

const marks: Record<string, number> = {}, mark = (k: string) => { marks[k] = Math.round(performance.now()); };
if (import.meta.env.DEV) window.site = () => ({ flight: flight && { ...flight }, y: camera.position.y, p, pTarget, arrival, tier, share, dpr, elapsed, marks, fall: slots.uSplash.value.x, rate, seaT, sound: sound.on, score: sound, waiting }); // (for tools/check.mjs)

async function start() {
  mark('start');
  // Every program is ready before the light opens, so nothing stutters on the way (they compile while the rest arrives).
  renderer.setRenderTarget(mirror); // (a program for the screen is not the same as one for a texture)
  const programs = renderer.compileAsync(scene, camera).then(() => mark('programs'));
  renderer.setRenderTarget(null);
  await materials(); mark('materials'); await programs;
  resize(); scrollTo(0, 0);
  legs.forEach(l => { l.points.visible = false; });
  // Each cloud is drawn once, unseen: the first time a program is used, the driver stops to think.
  swarm.range(.001); renderer.setRenderTarget(mirror);
  for (const l of legs) for (const w of [0, .5, 1]) { l.points.visible = true; l.u.uW.value = w; renderer.render(scene, camera); l.points.visible = false; }
  renderer.setRenderTarget(null); mark('warm');
  if (capture) {
    window.renderAt = (t, at, intro = 1, over) => { flight = over ? { a: over[0], b: over[1], t: over[2], time: 1 } : null; p = flight ? along(flight) : at; seaT = t; arrival = intro; hand.update(1 / 30, new THREE.Vector2(.5, .5), W / H, 0, 0, tmp.copy(focus).lerp(camera.position, .55)); draw(t, 1 / 30); };
    body.classList.remove('locked'); body.classList.add('ready', 'awake'); window.sceneReady = true;
    return;
  }
  draw(0, .016); mark('drawn'); before = performance.now(); arrival = reduced || params.has('stop') ? 1 : 0;
  body.classList.add('awake');
  let again = false; try { again = !!sessionStorage.getItem(OPENED); } catch { /* storage may be blocked */ }
  if (arrival === 1) arrived(); else if (!again) { waiting = 8; body.classList.add('waiting'); }
  if (chosen() !== 'off') void sound.preparar();
  // The first gesture opens it; one more, once it is on its way, goes straight to the name.
  const hurry = (e: Event) => {
    if (arrival === 1) return ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(ev => removeEventListener(ev, hurry));
    if (waiting > 0) { open(); if (e.type === 'pointerdown') strike(.5); return; }
    if (performance.now() - opened > 1100) arrival = Math.max(arrival, .72);
  };
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, hurry, { passive: true });
  requestAnimationFrame(frame);
}
start().catch(e => { console.error(e); plain(); });
