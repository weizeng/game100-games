const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'games', 'zipcanyon', 'index.html');
const output = path.join(root, '.artifacts', 'crazygames', 'canyon-runway', 'game');

function replaceOnce(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`Missing export marker: ${pattern}`);
  return html.replace(pattern, replacement);
}

let html = fs.readFileSync(source, 'utf8');
html = replaceOnce(html, /<!-- GAME UI BEGIN -->[\s\S]*?<!-- GAME UI END -->\r?\n/, '');
html = replaceOnce(html, /\/\* APP TEST BEGIN \*\/[\s\S]*?\/\* APP TEST END \*\/\r?\n/, '');
html = replaceOnce(html, /<html lang="zh-CN">/, '<html lang="en">');
html = replaceOnce(html, /<title>峡谷滑索<\/title>/, '<title>Canyon Runway</title>');
if (/https?:\/\/|\bNativeBridge\b|\b__T\b/.test(html)) {
  throw new Error('Unexpected remote resource, app bridge, or test hook in CrazyGames build');
}

fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'index.html'), html);
console.log(`CrazyGames candidate: ${path.join(output, 'index.html')}`);
