import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import drawScene from './scenes.js';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('masa.html');
const defs = html.match(/<defs>[\s\S]*?<\/defs>/)[0];
const study = read('forest-study.css');
const drawing = html.slice(html.indexOf('/* crtež */'), html.indexOf('.cols{'));
const palette = html.slice(html.indexOf(':root{'), html.indexOf('--sans:'));
// Animaciju kontroliše stranica, jer spoljašnji SVG ima sopstvene medijske upite.
const css = palette + '}\n' + drawing.replace(/@media[^]*?\n}/, '').replace(/^@keyframes.*$/gm, '')
  + study.slice(study.indexOf('.study{'), study.indexOf('@media(prefers-reduced-motion'));
const directory = new URL('../../public/dioramas/', import.meta.url);
mkdirSync(directory, { recursive: true });

for (const [file, mode] of [['forest', 'mass'], ['field', 'wheat'], ['river', 'river']]) {
  const { terrain, pin } = drawScene(mode);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 780 470">
<style>${css}</style>
${defs}
<g mask="url(#vig)" id="scene">${terrain}</g>
<g id="pins">${pin}</g>
</svg>\n`;
  if (/NaN|undefined|Infinity/.test(svg)) throw new Error(file);
  writeFileSync(new URL(file + '.svg', directory), svg);
}
