// The site, alive, without a window: node tools/check.mjs <journey|pace|enter|plain|calm|phone|sound>
// Needs `npm run dev -- --port 5210`. Each part takes under a minute; run `pace` alone.
import { abrir } from './chrome.mjs';
const part = process.argv[2] ?? 'journey';
const ports = { journey: 9421, pace: 9422, enter: 9423, plain: 9424, calm: 9425, phone: 9426, sound: 9427 };
const c = await abrir(part === 'phone' ? { w: 390, h: 844, port: ports.phone } : { port: ports[part] });
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (q, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(80)) if (await c.evaluar(q)) return true; return false; };
let bad = 0;
const ok = (what, yes, more = '') => { console.log(yes ? '  ok ' : ' BAD ', what, more); if (!yes) bad++; };
const key = async (k, code) => { for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code }); };
const at = "(document.querySelector('.panel.on')?.dataset.stop ?? '')";
if (part === 'calm') await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await c.ir(part === 'plain' ? '?list' : '', 200);
if (part === 'sound') { // (real clicks: the browser tells them from the ones a script makes)
  const click = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  const lit = "document.querySelector('#sound').classList.contains('is-on')", middle = async q => { const r = await c.evaluar(`(() => { const r = document.querySelector('${q}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); await click(...r); };
  ok('the light waits', await until('!!window.site && site().waiting > 0')); await wait(1500);
  await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 300, deltaX: 0, deltaY: 60 });
  ok('scrolling opens it, in silence', await until('site().arrival > 0', 3000) && !(await c.evaluar('site().sound')));
  await until("document.body.classList.contains('ready')"); await wait(3500);
  let t = Date.now(); await click(300, 500); ok('a click brings the sound', await until('site().score.suena', 4000) && await c.evaluar(lit), `${Date.now() - t} ms`);
  await middle('#sound'); await wait(500); ok('its button turns it off', !(await c.evaluar('site().sound')) && !(await c.evaluar(lit)));
  await click(300, 500); await wait(600); ok('and it stays off', !(await c.evaluar('site().sound')));
  await c.ir('', 200); await until('!!window.site && site().arrival >= 0'); ok('once a visit, it opens by itself', (await c.evaluar('site().waiting')) === 0);
  await until("document.body.classList.contains('ready')"); await click(300, 500); await wait(800); ok('another day, still off', !(await c.evaluar('site().sound')));
  await middle('#sound'); await until('site().score.suena', 9000); ok('its button turns it on, with one click', await c.evaluar('site().sound'));
  await c.evaluar('sessionStorage.clear()'); await c.ir('', 200); await until('!!window.site && site().waiting > 0'); await wait(4500);
  t = Date.now(); await middle('#seed'); ok('touching the light opens it and sounds', await until('site().score.suena && site().arrival > 0', 4000), `${Date.now() - t} ms`);
  await c.evaluar('sessionStorage.clear()'); await c.ir('', 200); await until('!!window.site && site().waiting > 0');
  ok('left alone, it opens too', await until('site().arrival > 0', 11000));
}

if (part === 'plain') {
  ok('the list shows', await until("document.body.classList.contains('nogl')"));
  ok('every piece is linked', (await c.evaluar("[...document.querySelectorAll('.enter')].filter(a => a.offsetHeight > 0 && a.href).length")) === 7);
  ok('the name is readable', (await c.evaluar("document.querySelector('.hz').offsetHeight")) > 20);
  c.errores--; // (it says on purpose that it is showing the list)
} else {
  const t0 = Date.now();
  ok('awake', await until("document.body.classList.contains('awake')"), `${Date.now() - t0} ms ${JSON.stringify(await c.evaluar('site().marks'))}`);
  ok('ready', await until("document.body.classList.contains('ready')"));
  ok('at the horizon', await until(`${at} === '0'`));
}
if (part === 'journey' || part === 'phone' || part === 'calm') {
  for (let k = 1; k <= 8; k++) { await key('ArrowDown', 40); ok(`stop ${k}`, await until(`${at} === '${k}'`, 6000)); }
  await wait(2500);
  ok('nothing wider than the screen', await c.evaluar('document.documentElement.scrollWidth <= innerWidth'));
  ok('the eight names are on the screen', await c.evaluar("[...document.querySelectorAll('.lbl b')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })"));
  ok('no name covers another', await c.evaluar("(() => { const r = [...document.querySelectorAll('.lbl b')].map(b => b.getBoundingClientRect()); return r.every((a, i) => r.every((b, j) => i >= j || a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top)); })()"));
  await c.evaluar("document.querySelectorAll('.lbl')[3].click()"); ok('a name takes you to its piece', await until(`${at} === '4' && site().p === 4`, 9000));
  await key('l', 76); ok('language', (await c.evaluar("document.documentElement.lang + document.querySelector('.panel.on .enter span').textContent")).match(/^(esENTRAR|enENTER)$/) !== null);
  await c.evaluar('scrollBy(0, innerHeight * .5)'); ok('left halfway, it settles on a stop', await until(`${at} !== '' && Math.abs(scrollY / (innerHeight * 1.5) % 1) < .01`, 9000));
}
if (part === 'enter') {
  await c.evaluar("history.pushState = null; document.querySelector('.panel[data-stop=\"1\"] .enter').href = location.origin + '/?arrived'");
  await key('ArrowDown', 40); await until(`${at} === '1'`);
  await c.evaluar("document.querySelector('.panel[data-stop=\"1\"] .enter').click()");
  await wait(1500); ok('the words leave', await c.evaluar("+getComputedStyle(document.querySelector('.hud')).opacity < .1"));
  ok('it arrives', await until("location.search === '?arrived'", 5000));
  ok('Abismo opens as a plain link', await until("!!document.querySelector('.panel[data-stop=\"6\"] .enter') && !document.querySelector('.panel[data-stop=\"6\"] .enter').hasAttribute('data-dive')"));
  await until('!!window.site && site().arrival === 1');
  ok('sound turns on', await c.evaluar("(async () => { document.querySelector('#sound').click(); await new Promise(r => setTimeout(r, 6000)); return document.querySelector('#sound').classList.contains('is-on') && site().sound; })()"));
}
if (part === 'pace') {
  await c.evaluar("window.__f = []; (() => { let a = performance.now(); const g = t => { __f.push([scrollY / (innerHeight * 1.5), t - a]); a = t; requestAnimationFrame(g); }; requestAnimationFrame(g); })()");
  for (let k = 1; k <= 8; k++) { await key('ArrowDown', 40); for (let i = 0; i < 40; i++) { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800 + 500 * Math.sin(i * .4 + k), y: 500 + 300 * Math.cos(i * .31) }); await wait(80); } }
  const r = await c.evaluar("(() => { const d = __f.slice(5).map(x => x[1]).sort((a, b) => a - b); return { n: d.length, mean: d.reduce((a, b) => a + b) / d.length, p99: d[Math.floor(d.length * .99)], worst: __f.slice(5).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x.map(v => +v.toFixed(2))) }; })()");
  console.log(JSON.stringify(r)); ok('it runs smooth', r.mean < 18 && r.p99 < 25);
}
await c.cerrar();
ok('no errors in the console', c.errores <= 0, String(c.errores));
process.exit(bad ? 1 : 0);
