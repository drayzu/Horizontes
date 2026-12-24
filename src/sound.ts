import type { Plan, Motor } from './horizontes/sonido/motor';
import type { Config, Escena, Toque } from './horizontes/sonido/director';
import { crearSonido } from './horizontes/sonido/obra';
import { hz } from './horizontes/sonido/notas';

/**
 * The site's score, on the series' engine (made in the browser, no files). It comes up slowly with
 * the first gesture (browsers allow none before) and stays off for whoever turned it off.
 *
 * One A that never stops, as in Vida, and the sea. Each piece adds its own note to the chord, the
 * same it has at the end of the series, so the seven together are the chord the day begins with. Under the water the
 * chord closes. No held bass, nothing that threatens.
 */
const PLAN: Plan = {
  sostenidos: { calido: [hz('D3'), hz('A3')], cuerdas: [hz('D3'), hz('A3')], vidrio: [hz('A4'), hz('E5')], brillo: [hz('A5')] },
  texturas: ['aire', 'enjambre', 'burbujas', 'mar'],
  golpes: { 'piano-suave': ['D4', 'A4', 'D5', 'E5', 'F#5', 'A5'].map(hz), gota: ['A4', 'D5', 'E5', 'F#5', 'A5'].map(hz), latido: [hz('D3')], destello: [hz('A4')] },
};
const CFG: Config = {
  plan: PLAN,
  capas: {
    note: { instr: 'vidrio', base: .28, seco: .45, envio: .7, deriva: .12 },
    warm: { instr: 'calido', base: .42, seco: .45, envio: .65, deriva: .3 },
    strings: { instr: 'cuerdas', base: .38, seco: .4, envio: .75, deriva: .3 },
    shine: { instr: 'brillo', base: .14, seco: .3, envio: .8, deriva: .3 },
    swarm: { instr: 'enjambre', base: .22, seco: .35, envio: .75, deriva: .2 },
    sea: { instr: 'mar', base: .34, seco: .7, envio: .35, deriva: .1 },
    bubbles: { instr: 'burbujas', base: .3, seco: .6, envio: .5, deriva: .2 },
  },
  campana: { instr: 'piano-suave', nivel: .16, envio: .8, seco: .35 },
  tu: { instr: 'vidrio', notas: 'A4', nivel: .05 },
  aire: { nivel: .05, desde: 180, hasta: 900 },
};
const notes = (s: string, step = 1, level = .2, after = .4): Toque[] => s.split(' ').map((nota, i) => ({ instr: 'piano-suave', nota, nivel: level * (1 - .04 * i), envio: .85, seco: .4, pan: -.25 + .12 * i, tras: after + i * step }));
type Layer = [string, number] | [string, number, number];
const A = (n: number): Layer => ['A4', n], sea = (n: number, cut = 2200): Layer => ['', n, cut];
const drops = (notas: string, ritmo: number, nivel = .04) => ({ instr: 'gota', notas, ritmo, nivel });

const SCENES: Record<string, Escena> = {
  horizon: { capas: { note: A(.7), sea: sea(.75), warm: ['D3 A3', .24, 1100] }, tu: true, fundido: 5 },
  space: { capas: { note: A(.6), sea: sea(.5), warm: ['D3 A3 D4', .42, 2000], swarm: ['', .3, 5000] }, llegada: notes('D4 A4'), lluvia: drops('A4 D5', .5), fundido: 5 },
  time: { capas: { note: A(.7), sea: sea(.5), warm: ['D3 A3 D4', .44, 2200], strings: ['D3 A3', .3, 1900] }, llegada: notes('A4'), lluvia: drops('A5', 1, .03), fundido: 5 },
  far: { capas: { note: A(.6), sea: sea(.45), warm: ['D3 A3 D4', .46, 2500], strings: ['D3 A3 D4', .36, 2300], swarm: ['', .35, 6000] }, llegada: notes('A4 D5'), lluvia: drops('A4 D5 A5', 1.1), fundido: 5 },
  infinite: { capas: { note: A(.6), sea: sea(.4), warm: ['D3 A3 E4', .46, 2700], strings: ['D3 A3', .4, 2400], shine: ['A5', .4] }, llegada: notes('A4 E5'), lluvia: { ...drops('A4 E5 A5', .7, .035), arpegio: true }, fundido: 5 },
  mind: { capas: { note: A(.75), sea: sea(.35), warm: ['D3 A3 D4 E4', .46, 2700], shine: ['A5', .3], swarm: ['', .5, 6500] }, tu: true, llegada: notes('E5 A5'), lluvia: drops('A4 E5 A5', 1.8, .03), fundido: 5 },
  abyss: { capas: { note: A(.6), warm: ['F#3 A3', .30, 750], bubbles: ['', .45, 1700] }, tu: true, llegada: notes('F#5', 1, .15, 1.2), fundido: 5 },
  life: { capas: { note: A(.7), sea: sea(.45), warm: ['D3 A3 F#4', .5, 2600], strings: ['D3 A3 F#4', .46, 2500] }, pulso: { instr: 'latido', nota: 'D3', cada: 1 / .98, nivel: .3, envio: .25 }, llegada: notes('A4 D5 F#5'), fundido: 5 },
  seven: { capas: { note: A(.7), sea: sea(.6, 2800), warm: ['D3 A3 E4 F#4', .54, 3400], strings: ['D3 A3 F#4', .54, 3000], shine: ['A5 E6', .35], swarm: ['', .3, 6500] }, tu: true, llegada: [{ instr: 'destello', nota: 'A4', nivel: .09, envio: .85, seco: .35 }, ...notes('D4 A4 D5 E5 A5 F#5', .8, .19, .6)], fundido: 7 },
};
const ORDER = ['horizon', 'space', 'time', 'far', 'infinite', 'mind', 'abyss', 'life', 'seven'];
/** The scene at a place of the journey. */
export const sceneAt = (p: number) => ORDER[Math.min(Math.max(Math.round(p - .12), 0), ORDER.length - 1)];

let engine: Motor | null = null;
/** While time is stopped, the sound holds its breath too (0 … 1). */
export const breath = { held: 0, under: 0 };
export const sound = crearSonido(CFG, SCENES, { nivel: 1.1, gancho: m => {
  engine = m;
  const low = m.ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 120; low.Q.value = .6; // (the sea without its rumble)
  m.pleno.disconnect(); const ears = m.ctx.createBiquadFilter(); ears.type = 'lowpass'; ears.frequency.value = 20000; ears.Q.value = .3; // (under the water everything is further)
  m.pleno.connect(low).connect(ears).connect(m.nivel);
  return () => { ears.frequency.setTargetAtTime(20000 * Math.pow(.13, breath.under), m.ctx.currentTime, .5); return { silencio: breath.held }; };
} });
/** The hand on the water: a drop, higher to the right. */
export function strike(x: number) {
  if (!sound.on || !engine) return;
  const n = ['A4', 'D5', 'E5', 'F#5', 'A5'];
  engine.toque('gota', hz(n[Math.min(Math.floor(x * n.length), n.length - 1)]), .13, { pan: x * 1.4 - .7, envio: .85, seco: .45 });
}
