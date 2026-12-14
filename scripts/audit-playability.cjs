// Playability & Game-Feel Quantitative Auditor across all standalone games.
// Usage: node scripts/audit-playability.cjs [--json=.artifacts/playability-audit.json] [--top=25]
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const gamesDir = path.join(root, 'games');
const ids = fs.readdirSync(gamesDir).filter(id => fs.existsSync(path.join(gamesDir, id, 'index.html'))).sort();

const jsonArg = process.argv.find(a => a.startsWith('--json='));
const topArg = process.argv.find(a => a.startsWith('--top='));
const topN = topArg ? +topArg.slice('--top='.length) : 20;

const rows = [];
for (const id of ids) {
  const html = fs.readFileSync(path.join(gamesDir, id, 'index.html'), 'utf8');
  const meta = JSON.parse(fs.readFileSync(path.join(gamesDir, id, 'meta.json'), 'utf8'));
  const stripped = html.replace(/<!-- GAME UI BEGIN -->[\s\S]*?<!-- GAME UI END -->/, '');
  const scripts = [...stripped.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join('\n').trim();
  const lines = scripts ? scripts.split('\n').length : 0;
  const bytes = scripts.length;

  // 1. Gameplay Code Depth (0-30 pts)
  const depthScore = Math.min(30, Math.round((Math.min(bytes, 24000) / 24000) * 20 + (Math.min(lines, 280) / 280) * 10));

  // 2. Visual Craftsmanship (0-25 pts)
  let visualScore = 0;
  if (/FX\.(tile|orb|stage|shadow|burst|glow)/.test(scripts)) visualScore += 8;
  if (/FX\.hidpi|devicePixelRatio/.test(scripts)) visualScore += 5;
  if (/quadraticCurveTo|bezierCurveTo|ellipse|createLinearGradient|createRadialGradient|THREE\b/.test(scripts)) visualScore += 7;
  if (/GameUI\.sprites|UI\.sprites|drawImage/.test(scripts)) visualScore += 5;

  // 3. Game Feel & Input Smoothness (0-25 pts)
  let feelScore = 0;
  if (/combo|连击|连中|连锁/i.test(scripts)) feelScore += 6;
  if (/GameUI\.juice|UI\.juice|shake|freeze|hitstop/i.test(scripts)) feelScore += 7;
  if (/coyote|buffer|perfect|great|完美|暴击/i.test(scripts)) feelScore += 5;
  const needsDrag = /pointermove/.test(scripts);
  if (!needsDrag || /pointercancel|setPointerCapture/.test(scripts)) feelScore += 4;
  const usesDt = /\bdt\b/.test(scripts);
  if (!usesDt || /Math\.min\s*\([^)]*(?:0\.05|0\.1|\.05|\.1|50|100|0\.033|\.033|0\.04|\.04|0\.06|\.06)/.test(scripts)) feelScore += 3;

  // 4. Check session controls, independent of genre. Pacing needs playtesting.
  let replayScore = 0;
  if (/visibilitychange/.test(scripts) && /pause/i.test(scripts)) replayScore += 5;
  if (/resume|继续游戏/i.test(scripts)) replayScore += 5;
  if (/restart|againBtn|retryBtn|重新开始|再来一局/i.test(scripts)) replayScore += 5;
  if (/storageSet|localStorage\.setItem/.test(scripts) && /storageGet|localStorage\.getItem/.test(scripts)) replayScore += 5;

  const total = depthScore + visualScore + feelScore + replayScore;
  rows.push({ id, name: meta.name, category: meta.category, studio: meta.studio, total, depthScore, visualScore, feelScore, replayScore, lines, bytes });
}

rows.sort((a, b) => a.total - b.total || a.lines - b.lines);
const avg = (rows.reduce((s, r) => s + r.total, 0) / rows.length).toFixed(1);
const tiers = {
  excellent80Plus: rows.filter(r => r.total >= 80).length,
  good65To79: rows.filter(r => r.total >= 65 && r.total < 80).length,
  fair50To64: rows.filter(r => r.total >= 50 && r.total < 65).length,
  shallowUnder50: rows.filter(r => r.total < 50).length
};

if (jsonArg) {
  const outFile = path.resolve(root, jsonArg.slice('--json='.length));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify({ totalGames: rows.length, averageScore: +avg, tiers, lowest: rows.slice(0, 60), all: rows }, null, 2) + '\n');
}

console.log(`Playability Audit: ${rows.length} games | avg ${avg}/100 | >=80: ${tiers.excellent80Plus}, 65-79: ${tiers.good65To79}, 50-64: ${tiers.fair50To64}, <50: ${tiers.shallowUnder50}`);
console.log(`Lowest ${topN} priority candidates:`);
for (const r of rows.slice(0, topN)) {
  console.log(`  [${String(r.total).padStart(2)}/100] ${r.id.padEnd(13)} (${r.name} · ${r.category}) lines=${r.lines} depth=${r.depthScore} vis=${r.visualScore} feel=${r.feelScore} rep=${r.replayScore}`);
}
