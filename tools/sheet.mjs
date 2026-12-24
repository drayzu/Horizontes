// Pictures of the site without a window: node tools/sheet.mjs <out.jpg> <p[@intro][:seconds],…> [cols] [WxH] [ui]
// A moment of a flight from one stop to a far one: 1-7~0.4 (from, to, how far along 0 … 1), instead of <p>.
// Needs `npm run dev -- --port 5210`. The same instant always gives the same picture.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrir } from './chrome.mjs';
const [out, list, cols = 3, size = '1600x900', ui = ''] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number), dir = mkdtempSync(join(tmpdir(), 'sheet-'));
const c = await abrir({ w, h, port: Number(process.env.PORT_CHROME ?? 9410) });
await c.ir(`?capture${ui ? '&ui' : ''}`, 300);
for (let i = 0; i < 200 && !(await c.evaluar('window.sceneReady === true')); i++) await new Promise(r => setTimeout(r, 150));
const shots = list.split(',');
for (const [i, x] of shots.entries()) {
  const fly = /^(\d)-(\d)~([\d.]+)$/.exec(x);
  if (fly) {
    await c.evaluar(`(() => { for (let k = 0; k < 6; k++) renderAt(${20 + fly[3] * 4.6} - (5 - k) / 30, 0, 1, [${fly.slice(1).map(Number)}]); })(); new Promise(r => setTimeout(r, 60))`);
    writeFileSync(join(dir, `${String(i).padStart(3, '0')}.jpg`), await c.foto(92)); continue;
  }
  const [, p, intro = 1, t = 20 + i] = /^([\d.]+)(?:@([\d.]+))?(?::([\d.]+))?$/.exec(x);
  await c.evaluar(`(() => { for (let k = 0; k < 24; k++) renderAt(${t} - (23 - k) / 30, ${p}, ${intro}); })(); new Promise(r => setTimeout(r, ${ui ? 1500 : 60}))`);
  writeFileSync(join(dir, `${String(i).padStart(3, '0')}.jpg`), await c.foto(92));
}
const tw = Number(process.env.WIDTH ?? (shots.length === 1 ? w : 640));
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, '%03d.jpg'), '-vf', `scale=${tw}:-1,tile=${Math.min(cols, shots.length)}x${Math.ceil(shots.length / cols)}`, '-frames:v', '1', out], { stdio: 'inherit' });
rmSync(dir, { recursive: true });
process.exit((await c.cerrar()) ? 1 : 0);
