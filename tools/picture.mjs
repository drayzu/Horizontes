// public/og.jpg, the link preview: node tools/picture.mjs
import { writeFileSync, rmSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { abrir } from './chrome.mjs';
const c = await abrir({ port: 9441, w: 1200, h: 630 });
await c.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
await c.ir('?capture&ui', 500);
for (let i = 0; i < 100 && !(await c.evaluar('!!window.sceneReady')); i++) await new Promise(r => setTimeout(r, 100));
await c.evaluar('(() => { for (let i = 0; i < 40; i++) renderAt(12 + i / 30, 0); })()');
await new Promise(r => setTimeout(r, 1200));
writeFileSync('og.tmp.jpg', await c.foto(98)); await c.cerrar();
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'og.tmp.jpg', '-vf', 'scale=1200:630:flags=lanczos', '-q:v', '2', 'public/og.jpg'], { stdio: 'inherit' });
rmSync('og.tmp.jpg'); console.log('public/og.jpg', Math.round(statSync('public/og.jpg').size / 1024), 'KB'); process.exit(0);
