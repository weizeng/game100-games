// Inline the shared walk into each standalone game. Scene meshes, coordinate
// transforms, reference data and the Game UI block stay in their own files.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Script } = require('node:vm');
const guidebook = require('./guidebook.json');
const views = require('./places.cjs');
const layout = require('./layout.cjs');
const routes = require('./routes.cjs');
const games = path.resolve(__dirname, '../../games');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const source = name => read(path.join(__dirname, name)).trimEnd();

function sync(id, html) {
  const place = { id, ...guidebook[id], views: views[id] };
  if (!place.views?.length || !place.title) throw Error('Missing scenic settings for ' + id);
  function block(name, content, htmlComment = false) {
    const marker = edge => (htmlComment ? '<!-- ' : '// ') + 'SCENIC ' + name + ' ' + edge + (htmlComment ? ' -->' : '');
    const from = marker('BEGIN'), to = marker('END');
    const i = html.indexOf(from), j = html.indexOf(to);
    if (i < 0 || j < i || i !== html.lastIndexOf(from) || j !== html.lastIndexOf(to)) {
      throw Error(id + ' missing or duplicated ' + name + ' block');
    }
    html = html.slice(0, i + from.length) + '\n' + content.replace(/\r\n/g, '\n') + '\n' + html.slice(j);
  }
  block('STYLE', ['<style>', source('walk.css'), source('maps.css'), '</style>'].join('\n'), true);
  block('LAYOUT', layout(place), true);
  block('RENDER', source('render.js'));
  block('WIND', source('wind.glsl'));
  block('SKY', source('sky.glsl'));
  block('LIGHT', source('light.glsl'));
  const lakes = {
    guilin: ['.059,.435,.404', '.065,.19,.29'],
    xihu: ['.095,.445,.49', '.09,.24,.36'],
    yuanmingyuan: ['.115,.39,.405', '.115,.26,.32'],
    fenghuang: ['.14,.385,.37', '.061,.13,.25'],
    zhuozheng: ['.14,.40,.32', '.12,.22,.28']
  };
  if (lakes[id]) {
    const [day, dusk] = lakes[id];
    block('SHORE', source('shore.js'));
    block('WATER', source('water.glsl').replace('// RAFT_WAKE', id==='guilin' ? source('wake.glsl') : '').replace('WATER_DAY', 'vec3(' + day + ')').replace('WATER_DUSK', 'vec3(' + dusk + ')'));
  }
  if (html.includes('// SCENIC CANOPY BEGIN')) {
    block('CANOPY', 'const withNormals=' + place.twilight + ';\n' + source('canopy.js'));
    block('TEXTURE', source('leaf-texture.js'));
    block('LEAVES', source('leaves.glsl').replace('LEAF_RANGE', place.metres ? '660.' : id === 'xihu' ? '97.' : place.modelMap ? '(139.+overview*440.)' : '149.'));
  }
  const symbols = Object.fromEntries(['guide','stop','mute','sound','light','night'].map(k => [k, layout.paths[k]]));
  block('WALK', [
    'const place=' + JSON.stringify(place) + ';',
    'const symbols=' + JSON.stringify(symbols) + ';',
    source('walk.js'), source('move.js'), source('journey.js'), source('photo.js')
  ].join('\n'));
  block('ROUTES', routes.bundle(id));
  if (place.field) block('FIELD', source('field.js'));
  if (!place.modelMap) block('SURVEY', source('survey.js'));
  block('FRAME', source('frame.js'));
  const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  new Script(script, { filename: id + '/index.html' });
  return html;
}
module.exports = { sync };

if (require.main === module) {
  const check = process.argv.includes('--check');
  const changes = [];
  for (const id of fs.readdirSync(games)) {
    const meta = path.join(games, id, 'meta.json');
    if (!fs.existsSync(meta) || JSON.parse(read(meta)).series !== 'heritage3d') continue;
    const file = path.join(games, id, 'index.html');
    const before = read(file), after = sync(id, before);
    if (before !== after) changes.push({ file, id, after });
  }
  for (const { file, id, after } of changes) {
    if (!check) fs.writeFileSync(file, after);
    console.log(check ? 'Stale' : 'Updated', id);
  }
  if (check && changes.length) process.exitCode = 1;
  else console.log('Scenic games in sync.');
}
