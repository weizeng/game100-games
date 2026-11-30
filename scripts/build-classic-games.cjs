// Validates (and syncs shared GAME UI into) the five classic games:
// connectfour, colorlines, yahtzee, columns, pyramid.
// All five were upgraded in-place under games/<id>/ to 15-level standalone packages (v11+),
// so default runs NEVER overwrite their 15-level game code with legacy scripts/classics/*.cjs.
// Pass --legacy-out=<dir> to emit legacy v9 reference packages into a separate directory.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const catalog = require('./game-ui/catalog.cjs');
const challenges = require('./game-ui/challenges.cjs');
const { uiBlock } = require('./game-ui/block.cjs');

const root = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');
const legacyArg = process.argv.find(a => a.startsWith('--legacy-out='));
const IDS = ['connectfour', 'colorlines', 'yahtzee', 'columns', 'pyramid'];
const MARK_RE = /\n?<!-- GAME UI BEGIN -->[\s\S]*?<!-- GAME UI END -->\n?/;

if (legacyArg) {
  const outRoot = path.resolve(legacyArg.slice('--legacy-out='.length));
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');
  const css = read('classics/shell.css');
  const common = read('classics/shell.js');
  for (const id of IDS) {
    const g = require('./classics/' + id + '.cjs');
    const html = `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>${g.meta.name}</title><style>${css}\n${g.css || ''}\n@media(max-height:700px){.columns-frame #cv{height:42svh}.pyramid-stage canvas{max-height:33svh}}\n</style>${uiBlock(id, { ...g.meta, category: '经典重温' })}</head><body>\n<main class="wrap">\n<header class="topbar"><div><span class="edition">经典游乐场</span><h1>${g.meta.name}</h1></div><div class="tools"><button id="soundBtn" class="iconbtn" aria-label="切换音效">♪</button><button id="pauseBtn" class="iconbtn" aria-label="暂停游戏" disabled>Ⅱ</button></div></header>\n<div class="stats"><div><span>得分</span><b id="scoreV">0</b></div><div><span>最佳纪录</span><b id="bestV">0</b></div><div><span id="extraLabel">${g.extraLabel}</span><b id="extraV">—</b></div></div>\n<p id="status" class="status" role="status">${g.tagline}</p>\n${g.board}\n<div class="controls">${g.controls || ''}</div>\n<p class="hint">${g.hint}</p>\n</main>\n<section id="startScreen" class="overlay"><h2>${g.meta.name}</h2><p>${g.rules}</p><button id="startBtn" class="btn">开始游戏</button></section>\n<section id="pauseScreen" class="overlay hidden"><h2>休息一下</h2><p>进度已暂停，准备好再继续。</p><button id="resumeBtn" class="btn">继续游戏</button><button id="restartBtn" class="ghost">重新开始</button></section>\n<section id="endScreen" class="overlay hidden"><h2 id="endTitle">本局结束</h2><p id="endText"></p><button id="againBtn" class="btn">再玩一局</button><button id="menuBtn" class="ghost">返回菜单</button></section>\n${g.extraHtml || ''}\n<script>\nconst GAME_ID=${JSON.stringify(id)};\n${common}\n${g.script}\nui.init();\n</script></body></html>\n`;
    const dir = path.join(outRoot, id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    console.log(`Built legacy ${id} -> ${dir}`);
  }
  process.exit(0);
}

for (const id of IDS) {
  if (!catalog[id] || !challenges[id]) throw new Error(`Missing catalog/challenge entry for ${id}`);
  const dir = path.join(root, 'games', id);
  const htmlPath = path.join(dir, 'index.html');
  const metaPath = path.join(dir, 'meta.json');
  if (!fs.existsSync(htmlPath) || !fs.existsSync(metaPath)) throw new Error(`Missing classic package files for ${id}`);
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (meta.id !== id || meta.category !== '经典重温' || meta.studio !== 'Muse' || !Number.isInteger(meta.version) || meta.version < 9) {
    throw new Error(`Invalid classic meta.json for ${id}`);
  }
  const cur = fs.readFileSync(htmlPath, 'utf8').replace(/\r\n/g, '\n');
  if (!MARK_RE.test(cur)) throw new Error(`Missing GAME UI markers in ${id}`);
  const expected = cur.replace(MARK_RE, uiBlock(id, meta));
  for (const m of expected.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    new vm.Script(m[1], { filename: id });
  }
  if (check) {
    if (cur !== expected) throw new Error(`Outdated GAME UI in ${id}: run node scripts/sync-game-ui.cjs --only=${id}`);
  } else if (cur !== expected) {
    fs.writeFileSync(htmlPath, expected);
  }
  console.log(`${check ? 'Verified' : 'Synced'} ${id}`);
}
