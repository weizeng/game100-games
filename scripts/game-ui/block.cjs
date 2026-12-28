// Builds the inlined GAME UI block (palette vars + base.css + skin + runtime) shared by
// sync-game-ui.cjs and build-classic-games.cjs so both produce byte-identical output.
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./catalog.cjs');
const challenges = require('./challenges.cjs');
const custom = require('./custom.cjs');
const skins = require('./skins/index.cjs');
const css = fs.readFileSync(path.join(__dirname, 'base.css'), 'utf8');
const runtime = fs.readFileSync(path.join(__dirname, 'runtime.js'), 'utf8');
const engine = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
// Inline the equipment only in games that draw it.
const football = fs.readFileSync(path.join(__dirname, 'football.js'), 'utf8');
const curling = fs.readFileSync(path.join(__dirname, 'curling.js'), 'utf8');
const diver = fs.readFileSync(path.join(__dirname, 'diver.js'), 'utf8');
const equipment = { ascent: diver, deepdive: diver, kickrun: football, penalty: football, icecurl: curling, curlingduel: curling };
// 默认皮肤：B「精工流光 Crafted Arcade」。传 'none' 可生成无皮肤版本做对比。
const DEFAULT_SKIN = 'b';
const ARCHETYPE_BY_THEME = {
  arcade: 'arcade', space: 'arcade',
  wood: 'tabletop', paper: 'tabletop',
  lab: 'lab',
  magic: 'grimoire', ocean: 'grimoire',
  candy: 'candy', garden: 'candy', ice: 'candy', sky: 'candy', kitchen: 'candy',
};
function uiBlock(id, meta, skinArg) {
  const skin = skinArg === 'none' ? '' : (skinArg || DEFAULT_SKIN);
  const { theme, palette } = catalog[id];
  const archetype = ARCHETYPE_BY_THEME[theme] || 'candy';
  let vars = ['page','surface','soft','ink','muted','accent','on-accent','line','stage'].map((v,i) => `--${v}:${palette[i]}`).join(';');
  if (skin) vars += ';' + Object.entries(skins.vars(skin, theme, palette)).map(([k, v]) => `--${k}:${v}`).join(';');
  // 没有进阶规则的游戏（如科学实验）也接入皮肤，只是不显示模式切换。
  const config = { id, name: meta.name, theme, archetype, category: meta.category || '', icon: meta.icon, challenge: challenges[id] ? challenges[id].text : null };
  if (skin) config.skin = skin;
  const script = runtime.replace('__GAME_UI_CONFIG__', () => JSON.stringify(config)) + (skin ? '\n' + skins.fx() + '\n' + engine : '') + (equipment[id] ? '\n' + equipment[id] : '');
  return `\n<!-- GAME UI BEGIN -->\n<style>\n:root{${vars}}\n${css}\n${custom[id] || ''}\n${skin ? skins.css(skin) + '\n' : ''}</style>\n<script>\n${script}\n</script>\n<!-- GAME UI END -->\n`.replace(/\r\n/g, '\n');
}
module.exports = { uiBlock, DEFAULT_SKIN };
