// The whole score, rendered offline as it would sound live and measured: node tools/listen.mjs [out.wav] [seconds per stop]
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { abrir } from './chrome.mjs';
const out = process.argv[2] ?? 'score.wav', D = +(process.argv[3] ?? 9);
const NAMES = ['horizon', 'space', 'time', 'far', 'infinite', 'mind', 'abyss', 'life', 'seven'];
const c = await abrir({ port: 9431 }); await c.ir('?capture', 1500);
const b64 = await c.evaluar(`(async () => {
  while (!window.site) await new Promise(r => setTimeout(r, 100));
  const names = ${JSON.stringify(NAMES)}, frames = [];
  for (let k = 0; k < names.length * ${D} * 15; k++) { const s = k / 15 / ${D}; frames.push({ escena: names[Math.floor(s)], ritmo: s % 1 < .3 && s > 1 ? .4 : 0, tiempo: k / 15 }); }
  const b = await site().score.renderizar(frames, 15), blob = new Blob([b]);
  return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
})()`);
await c.cerrar();
writeFileSync(out, Buffer.from(b64, 'base64'));
const ff = (a, f) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...a, '-i', out, '-af', f, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const db = (s, k) => s.match(new RegExp(`${k}: ([-\\d.inf]+)`))?.[1];
const all = ff([], 'ebur128=peak=true'); console.log('whole: ', all.match(/I: +[-\d.]+ LUFS/g)?.at(-1), all.match(/Peak: +[-\d.]+ dBFS/)?.[0]);
NAMES.forEach((n, i) => {
  const at = ['-ss', String(i * D + 2), '-t', String(D - 2)], v = f => db(ff(at, f + 'volumedetect'), 'mean_volume');
  console.log(n.padEnd(9), 'mean', v(''), ' under 110 Hz', v('lowpass=f=110:p=2,lowpass=f=110:p=2,'), ' over 4 kHz', v('highpass=f=4000,'), ' peak', db(ff(at, 'volumedetect'), 'max_volume'));
});
