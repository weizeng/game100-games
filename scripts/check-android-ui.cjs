// Static resource verification only. Does not invoke Gradle, a compiler or an emulator.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
let xml2js;
try {
  ({ xml2js } = require('xml-js'));
} catch (_) {
  // Zero-dependency XML parser fallback producing { name, attributes, elements } trees
  xml2js = function parseXml(src) {
    const clean = src.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    const root = { elements: [] };
    const stack = [root];
    const tagRe = /<\/?([A-Za-z0-9_.:-]+)([\s\S]*?)(\/?)>/g;
    let m;
    while ((m = tagRe.exec(clean)) !== null) {
      const full = m[0], name = m[1], attrRaw = m[2], selfClose = m[3] === '/';
      if (full.startsWith('</')) {
        const top = stack.pop();
        assert.equal(top?.name, name, `Mismatched closing tag </${name}>`);
      } else {
        const attributes = {};
        for (const am of attrRaw.matchAll(/([A-Za-z0-9_.:-]+)\s*=\s*"([^"]*)"/g)) attributes[am[1]] = am[2];
        const node = { name, attributes, elements: [] };
        stack[stack.length - 1].elements.push(node);
        if (!selfClose) stack.push(node);
      }
    }
    assert.equal(stack.length, 1, 'Unclosed XML tags remain');
    return root;
  };
}
const root = path.resolve(__dirname, '../android/app/src/main');
const resources = new Map();
const idsByLayout = new Map();
const includes = new Map();
const xmlFiles = [];
const add = (type, name) => {
  if (!resources.has(type)) resources.set(type, new Set());
  resources.get(type).add(name);
};
function walk(dir) { return fs.readdirSync(dir, { withFileTypes:true }).flatMap(e => e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]); }
function visit(node, fn) { fn(node); (node.elements || []).forEach(e => visit(e,fn)); }
for (const file of walk(path.join(root,'res'))) {
  if (!file.endsWith('.xml')) {
    const type = path.basename(path.dirname(file)).split('-')[0];
    if (['drawable','mipmap'].includes(type) && /\.(png|jpg|jpeg|webp)$/.test(file)) {
      add(type, path.parse(file).name.replace(/\.9$/, ''));
    }
    continue;
  }
  const source = fs.readFileSync(file,'utf8');
  const tree = xml2js(source); // Reject malformed XML before checking references.
  const folder = path.basename(path.dirname(file)).split('-')[0];
  const name = path.basename(file,'.xml');
  if (folder !== 'values') add(folder,name);
  const ids = new Set();
  visit(tree, node => {
    if (folder === 'layout' && node.name === 'include' && node.attributes?.layout?.startsWith('@layout/')) {
      if (!includes.has(name)) includes.set(name, []);
      includes.get(name).push(node.attributes.layout.slice(8));
    }
    if (folder === 'values' && node.attributes?.name && ['color','string','style','dimen','bool','integer'].includes(node.name)) add(node.name,node.attributes.name);
    const id = node.attributes?.['android:id'];
    if (id?.startsWith('@+id/')) {
      const value=id.slice(5); assert.ok(!ids.has(value),`Duplicate id ${value} in ${file}`); ids.add(value); add('id',value);
    }
  });
  if (folder === 'layout') idsByLayout.set(name,ids);
  xmlFiles.push({file,source});
}
let referenceCount=0;
function layoutIds(name, visited = new Set()) {
  if (visited.has(name)) return [];
  visited.add(name);
  assert.ok(idsByLayout.has(name), 'Missing layout ' + name);
  return [...idsByLayout.get(name), ...(includes.get(name) || []).flatMap(child => layoutIds(child, visited))];
}
for (const {file,source} of xmlFiles) for(const match of source.matchAll(/@(?!android:|null)(color|string|drawable|layout|menu|style|xml)\/([\w.]+)/g)) {
  assert.ok(resources.get(match[1])?.has(match[2]),`Missing @${match[1]}/${match[2]} in ${file}`); referenceCount++;
}
// These views must share the list's scroll surface; placing a discovery banner
// above SwipeRefreshLayout leaves it pinned while the user browses games.
const homeTree = xml2js(fs.readFileSync(path.join(root,'res/layout/activity_main.xml'),'utf8'));
const homeScrollIds = new Set();
visit(homeTree, node => {
  if (node.attributes?.['android:id'] === '@+id/home_scroll') {
    visit(node, child => {
      if (child.name === 'include' && child.attributes?.layout?.startsWith('@layout/')) {
        for (const id of layoutIds(child.attributes.layout.slice(8))) homeScrollIds.add(id);
      }
      const id = child.attributes?.['android:id'];
      if (id) homeScrollIds.add(id.slice(5));
    });
  }
});
for (const id of ['tab_panel_discover','tab_panel_library','tab_panel_topics','tab_panel_mine','science_banner','search_bar','quick_actions_row','cat_scroll','tag_scroll','continue_section_header','feat_section_header','new_section_header','recycler']) {
  assert.ok(homeScrollIds.has(id), `${id} must scroll with the homepage content`);
}
assert.ok(idsByLayout.get('activity_main')?.has('bottom_nav'), 'activity_main must include bottom_nav');
assert.ok(homeScrollIds.has('scenic_section'), 'Scenic shelf must scroll with the discovery page');
const activities = { MainActivity:['activity_main','dialog_download'], ScienceLabActivity:['activity_science_lab','item_science_card'], GameDetailActivity:['activity_game_detail'], SettingsActivity:['activity_settings'], GameActivity:['activity_game'] };
for(const [activity,layouts] of Object.entries(activities)) {
  const source=fs.readFileSync(path.join(root,'java/com/game100/center',activity+'.kt'),'utf8');
  const ids=new Set(layouts.flatMap(l=>layoutIds(l)));
  for(const m of source.matchAll(/findViewById(?:<[^>]+>)?\(R\.id\.(\w+)\)/g)) assert.ok(ids.has(m[1]),`${activity} has no view ${m[1]}`);
}
for(const file of walk(path.join(root,'java')).filter(f=>f.endsWith('.kt'))) {
  for(const m of fs.readFileSync(file,'utf8').matchAll(/(?<!android\.)R\.(color|string|drawable|layout|menu|xml|id)\.(\w+)/g)) assert.ok(resources.get(m[1])?.has(m[2]),`Missing R.${m[1]}.${m[2]} in ${file}`);
}
console.log(`Verified ${xmlFiles.length} XML resources, ${referenceCount} XML references and all Kotlin resource/view references. No compilation performed.`);
