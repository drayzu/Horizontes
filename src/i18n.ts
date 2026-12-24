export type Lang = 'en' | 'es';

const sup = (n: string) => `10<sup>${n}</sup>`;

const T: Record<Lang, Record<string, string>> = {
  en: {
    'intro.kick': 'DRAYZU · A SERIES',
    'series': 'A SERIES IN SEVEN PIECES',
    'hero.tag': 'Everything, from here.',
    'hero.hint': 'SCROLL TO TRAVEL',
    'enter': 'ENTER',
    'name.space': 'Espacio', 'name.time': 'Tiempo', 'name.civ': 'Destino', 'name.inf': 'Infinito',
    'name.men': 'Mente', 'name.abi': 'Abismo', 'name.vid': 'Vida',
    'pot.axis': '01 · WHERE?', 'pot.tag': 'From a quark to the edge of everything.',
    'pot.left': `${sup('−35')} m`, 'pot.right': `${sup('26')} m`,
    'time.axis': '02 · WHEN?', 'time.tag': 'From before the Big Bang to the last light.',
    'time.left': `${sup('−43')} s`, 'time.right': `${sup('100')} yr`,
    'civ.axis': '03 · HOW FAR?', 'civ.tag': 'From the first thought to the last thing we could ever build.',
    'civ.left': 'K 0.7', 'civ.right': 'K III',
    'inf.axis': "04 · WHAT'S BEYOND?", 'inf.tag': 'Beyond the last thing we could know.',
    'inf.left': '1', 'inf.right': '∞',
    'men.axis': "05 · WHO'S WATCHING?", 'men.tag': 'From one neuron to the minds we are making.',
    'men.left': '1', 'men.right': `${sup('27')} connections`,
    'abi.axis': '06 · WHY GO ON?', 'abi.tag': 'Down to the bottom of the sea, and back up to the light.',
    'abi.left': '1 atm', 'abi.right': '1 095 atm',
    'abi.note': 'It touches on difficult things',
    'vid.axis': '07 · WHAT DO WE DO WITH IT?', 'vid.tag': 'From a fire that has never gone out to those who may come.',
    'vid.left': `4 × ${sup('9')} yr`, 'vid.right': '¿?',
    'map.tag': 'A small place to look at something vast.',
    'rail.home': 'Start',
    'rail.map': 'Map',
    'lbl.pot': 'WHERE?', 'lbl.astro': 'THE LIBRARY', 'lbl.time': 'WHEN?', 'lbl.civ': 'HOW FAR?', 'lbl.inf': "WHAT'S BEYOND?",
    'lbl.men': "WHO'S WATCHING?", 'lbl.abi': 'WHY GO ON?', 'lbl.vid': 'WHAT DO WE DO WITH IT?',
    'nogl': 'Your browser cannot show the journey, so here is the series as a list.',
    'ui.sound': 'Sound', 'ui.play': 'Play', 'ui.lang': 'Español', 'ui.lang.k': 'ES', 'ui.lang.label': 'Ver en español',
  },
  es: {
    'intro.kick': 'DRAYZU · UNA SERIE',
    'series': 'UNA SERIE EN SIETE PIEZAS',
    'hero.tag': 'Todo, desde aquí.',
    'hero.hint': 'DESLIZA PARA VIAJAR',
    'enter': 'ENTRAR',
    'name.space': 'Espacio', 'name.time': 'Tiempo', 'name.civ': 'Destino', 'name.inf': 'Infinito',
    'name.men': 'Mente', 'name.abi': 'Abismo', 'name.vid': 'Vida',
    'pot.axis': '01 · ¿DÓNDE?', 'pot.tag': 'De un quark al borde de todo.',
    'pot.left': `${sup('−35')} m`, 'pot.right': `${sup('26')} m`,
    'time.axis': '02 · ¿CUÁNDO?', 'time.tag': 'De antes del Big Bang a la última luz.',
    'time.left': `${sup('−43')} s`, 'time.right': `${sup('100')} años`,
    'civ.axis': '03 · ¿ADÓNDE?', 'civ.tag': 'Del primer pensamiento a lo último que podríamos construir.',
    'civ.left': 'K 0,7', 'civ.right': 'K III',
    'inf.axis': '04 · ¿QUÉ HAY MÁS ALLÁ?', 'inf.tag': 'Más allá de lo último que podríamos saber.',
    'inf.left': '1', 'inf.right': '∞',
    'men.axis': '05 · ¿QUIÉN MIRA?', 'men.tag': 'De una neurona a las mentes que estamos haciendo.',
    'men.left': '1', 'men.right': `${sup('27')} conexiones`,
    'abi.axis': '06 · ¿PARA QUÉ SEGUIR?', 'abi.tag': 'Hasta el fondo del mar, y de vuelta a la luz.',
    'abi.left': '1 atm', 'abi.right': '1 095 atm',
    'abi.note': 'Toca temas difíciles',
    'vid.axis': '07 · ¿QUÉ HACEMOS CON ELLA?', 'vid.tag': 'De un fuego que nunca se ha apagado a los que quizá vengan.',
    'vid.left': `4 × ${sup('9')} años`, 'vid.right': '¿?',
    'map.tag': 'Un lugar pequeño para mirar lo enorme.',
    'rail.home': 'Inicio',
    'rail.map': 'Mapa',
    'lbl.pot': '¿DÓNDE?', 'lbl.astro': 'LA BIBLIOTECA', 'lbl.time': '¿CUÁNDO?', 'lbl.civ': '¿ADÓNDE?', 'lbl.inf': '¿QUÉ HAY MÁS ALLÁ?',
    'lbl.men': '¿QUIÉN MIRA?', 'lbl.abi': '¿PARA QUÉ SEGUIR?', 'lbl.vid': '¿QUÉ HACEMOS CON ELLA?',
    'nogl': 'Tu navegador no puede mostrar el viaje, así que aquí está la serie como lista.',
    'ui.sound': 'Sonido', 'ui.play': 'Reproducir', 'ui.lang': 'English', 'ui.lang.k': 'EN', 'ui.lang.label': 'View in English',
  },
};

function initial(): Lang {
  try {
    const saved = localStorage.getItem('lang');
    if (saved === 'en' || saved === 'es') return saved;
  } catch { /* storage may be blocked */ }
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export let lang: Lang = initial();
export const t = (key: string) => T[lang][key] ?? key;

export function apply(next: Lang = lang) {
  lang = next;
  try { localStorage.setItem('lang', lang); } catch { /* ignore */ }
  document.documentElement.lang = lang;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach(el => { el.innerHTML = t(el.dataset.t!); });
  document.querySelectorAll<HTMLElement>('[data-t-label]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tLabel!)));
}
