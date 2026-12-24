// The clip of the README (media/vuelo.avif and .webp), recorded from the site itself: node tools/clip.mjs [frames folder]
// Three browsers draw a third of the frames each.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrir } from './chrome.mjs';
const W = 1840, H = 800, FPS = 24,
  dir = process.argv[2] ?? join(tmpdir(), 'portada-clip'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const OPEN = 2.4, LEG = .96, END = 1.12, LEN = OPEN + .2 + 8 * LEG + END, N = Math.round(LEN * FPS);
/** Where the journey is at a second of the clip: it opens, flies through the seven slowing down at each, and rests at the end. */
function at(s) {
  if (s < OPEN) return [0, .1 + .9 * s / OPEN];
  const x = Math.min(Math.max((s - OPEN - .2) / LEG, 0), 8), k = Math.floor(x), f = x - k;
  return [k + f - .09 * Math.sin(2 * Math.PI * f), 1];
}
/** A frame of film is many moments blended, as a shutter does: more of them the faster it goes, or what flies by would leave copies of itself in a row. */
const moments = i => { const v = Math.abs(at(i / FPS)[0] - at((i - 1) / FPS)[0]); return v < .004 ? 6 : v < .025 ? 18 : 36; };
const part = async j => {
  const c = await abrir({ port: 9451 + j, w: W, h: H }), a = Math.floor(N * j / 3), b = Math.floor(N * (j + 1) / 3);
  await c.ir('?capture', 500);
  for (let i = 0; i < 200 && !(await c.evaluar('!!window.sceneReady')); i++) await new Promise(r => setTimeout(r, 100));
  await c.evaluar(`(() => {
    const el = document.querySelector('#gl'), gl = el.getContext('webgl2'), w = el.width, h = el.height, one = new Uint8Array(w * h * 4), sum = new Uint32Array(w * h * 4);
    const out = new OffscreenCanvas(w, h), ctx = out.getContext('2d'), img = ctx.createImageData(w, h);
    window.film = async (list, keep) => {
      sum.fill(0);
      for (const m of list) { renderAt(...m); if (!keep) continue; const was = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, one); gl.bindFramebuffer(gl.FRAMEBUFFER, was); for (let k = 0; k < sum.length; k++) sum[k] += one[k]; }
      if (!keep) return '';
      for (let y = 0; y < h; y++) for (let x = 0, o = y * w * 4, i = (h - 1 - y) * w * 4; x < w * 4; x++) img.data[o + x] = x % 4 === 3 ? 255 : Math.round(sum[i + x] / list.length);
      ctx.putImageData(img, 0, 0); const b = new Uint8Array(await (await out.convertToBlob({ type: 'image/jpeg', quality: .97 })).arrayBuffer());
      let t = ''; for (let k = 0; k < b.length; k += 8192) t += String.fromCharCode(...b.subarray(k, k + 8192)); return btoa(t);
    };
  })()`);
  for (let i = Math.max(a - 12, 0); i < b; i++) {
    const n = i < a ? 6 : moments(i), list = Array.from({ length: n }, (_, k) => { const s = Math.max((i - 1 + (k + 1) / n) / FPS, 0), [p, intro] = at(s); return [20 + s, p, intro]; });
    const shot = await c.evaluar(`film(${JSON.stringify(list)}, ${i >= a})`);
    if (shot) writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(shot, 'base64'));
  }
  await c.cerrar(); return c.errores;
};
console.log(N, 'frames', LEN, 's; errors:', await Promise.all([0, 1, 2].map(part)), dir);
const fade = `fade=t=in:d=0.4,fade=t=out:st=${(LEN - 0.6).toFixed(2)}:d=0.6`;
const ff = (vf, ...a) => new Promise(r => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, 'f%04d.jpg'), '-vf', vf, ...a], { stdio: 'inherit' }).on('exit', r));
await Promise.all([
  ff(`${fade},format=yuv420p10le`, '-c:v', 'libsvtav1', '-preset', '6', '-crf', '37', '-loop', '0', 'media/vuelo.avif'),
  ff(`${fade},fps=12,scale=1000:-2`, '-c:v', 'libwebp_anim', '-quality', '58', '-compression_level', '4', '-loop', '0', 'media/vuelo.webp'),
]);
process.exit(0);
