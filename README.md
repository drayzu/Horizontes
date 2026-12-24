<p align="center">
  <a href="https://drayzu.github.io/"><picture><source type="image/avif" srcset="media/vuelo.avif"><img src="media/vuelo.webp" width="100%" alt="A light opens into a line over a dark sea and the word HORIZONTES rises from it. The camera flies low over the water while one swarm of light becomes each piece of the series: the Sun, a drop whose splash hangs in the air, a flower of mirrors round a star, a branching tree, an iris, the sea from below, a beating heart, and at dawn the seven together over the horizon."></picture></a>
</p>

<p align="center">
  <a href="https://drayzu.github.io/"><picture><source media="(prefers-color-scheme: dark)" srcset="media/link-dark.svg"><img src="media/link-light.svg" width="49%" alt="Enter drayzu.github.io"></picture></a>
</p>

<details>
<summary><sub>How it's made</sub></summary>
<br>

- One sea at night and one horizon, in Three.js. 420,000 points of light (170,000 on a phone) are everything there is to see: the name of the series, then each of its seven pieces, Espacio, Tiempo, Destino, Infinito, Mente, Abismo and Vida, and at the end the seven together as the day begins. Scrolling moves the camera, both ways; nothing is ever cut.
- The water is drawn per pixel and reflects the swarm as it is that instant. In Abismo the camera goes under it. The pointer stirs the light and leaves rings on the water; the iris of Mente follows it.
- The heart of Vida is a solid written as a formula, turned into points on the graphics card when the page opens.
- The sound is made in the browser, with no audio files, and comes up slowly with the first click, tap or key (whoever turns it off is not asked again): the sea, one note that never stops, and one more for each piece.
- A slower machine gets fewer points, `prefers-reduced-motion` is respected, and there is a plain list for browsers without WebGL.
- English and Spanish. Keys: `A` autoplay, `S` sound, `L` language; the arrows go stop by stop.
- `npm install`, `npm run dev`; pushing to `main` deploys to GitHub Pages, and `npm run deploy:dcc` publishes the same site at users.dcc.uchile.cl/~direyes.
- With `npm run dev -- --port 5210` running: `node tools/check.mjs journey` (also `phone`, `calm`, `plain`, `enter` and, alone, `pace`) tests the live page, `node tools/sheet.mjs` makes contact sheets, `node tools/listen.mjs` measures the score, and `node tools/clip.mjs` and `node tools/picture.mjs` record the clip above and the link preview.
- The map of the Earth is by [Solar System Scope](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reduced in size.

</details>
