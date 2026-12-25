// Symbols stay separate from mutable labels so text updates never remove the artwork.
const paths = {
  atlas: 'M3 4l6-2 6 3 6-2v17l-6 2-6-3-6 2z M9 2v17m6-14v17',
  camera: 'M4 7h4l2-3h4l2 3h4q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2 M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M18.5 10h.2',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0',
  light: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  night: 'M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12 M17 3v6m-3-3h6',
  sound: 'M3 9h4l5-5v16l-5-5H3z M15 9a5 5 0 0 1 0 6 M18 6a9 9 0 0 1 0 12',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 10l5 5m0-5-5 5',
  pause: 'M8 5v14m8-14v14',
  guide: 'M5 21V3m0 1c6-4 9 4 15 0v10c-6 4-9-4-15 0',
  stop: 'M5 5h14v14H5Z',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  fly: 'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5M2 16l10 5 10-5',
  pin: 'M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0M14.4 9a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0',
  prints: 'M6 3h15v15H6z M3 7v14h14 M6 15l5-5 4 4 2-2 4 4 M16 7h.1',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M16 8l-2.5 5.5L8 16l2.5-5.5Z',
  needle:'M12 2l8 18-8-4-8 4Z',
  exit:'M5 5l14 14M5 19L19 5'
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='pause'?3:1.7}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
const tool = (id, label, key, extra='') => `<span class="tool">${icon(key)}<button id="${id}" ${extra}>${label}</button></span>`;
const arrow = (id, label, key) => `<button id="${id}" aria-label="${label}">${icon(key)}</button>`;
module.exports = function layout(game) {
  const {title, subtitle, seal, total, field, twilight, dark} = game;
  const overview = game.mapTitle || (game.modelMap ? '山水全景' : '实地鸟瞰');
  return `<canvas id="weatherLayer" aria-hidden="true"></canvas>
<div id="play" class="hidden">
<div class="topbar">
 <button id="atlas" aria-label="导览图与集印进度">${icon('atlas')}导览 <b id="score">0</b><span>/ ${total}</span></button>
 <button id="weatherBtn" aria-pressed="true">${game.weather}</button>
 ${tool('light',dark?'日景':twilight?'夕阳':'暮色',dark?'light':'night')}
 ${tool('sound','静音','sound')}
 ${arrow('pauseBtn','暂停','pause')}
</div>
<div id="waypoint"><span id="bearing">${icon('needle')}</span><span id="direction"></span></div>
<div id="msg" role="status"></div>
<div id="stick"><div id="nub"></div></div>
<div class="guiding">
 <button id="speed" class="hidden" aria-label="调整导游步速">步速 1×</button>
 ${tool('tour','导游','guide')}
</div>
<div class="dock">
 ${tool('camera','第一人称','eye')}
 ${tool('fly','鸟瞰','fly')}
 ${tool('openGeo',overview,'pin')}
${field?' <button id="fieldBtn"><img id="thumb" alt="">实景</button>':''}
 ${tool('takePhoto','拍照','camera')}
</div>
</div>
<div class="overlay" id="startScr"><div class="ui-panel">
 <div class="masthead">
  <h1>${title}</h1><span class="seal">${seal}</span>
 </div>
 <p>${subtitle}</p>
 <div class="viewPicker">${arrow('prevView','上一处风景','left')}<span id="viewName"></span>${arrow('nextView','下一处风景','right')}</div>
 <button id="continueBtn" class="hidden"></button>
 <button class="btn" id="startBtn">${icon('compass')}<span>开始漫游</span></button>
 <div class="entryLinks">
  <button id="enterGeo">${icon('atlas')}${overview}</button>
  <button id="about">${icon('book')}游览手册</button>
  <button id="albumBtn">${icon('prints')}相册</button>
 </div>
</div></div>
<div id="sheet" class="hidden"><div id="paper" role="dialog" aria-labelledby="heading">
 <h2 id="heading"></h2><p id="note"></p>
 <section id="quest"><strong id="questTitle"></strong><p id="clue"></p><button id="autoBtn"></button></section>
 <div id="guide"><canvas id="chart"></canvas><div id="sites"></div></div>
 <div id="seals"></div>
 <div class="paperActions">
  <button id="resumeBtn">继续游览</button>
  <button id="restartBtn">再来一局</button>
  <button id="openAlbum">相册</button>
  <button id="homeBtn">回到首页</button>
 </div>
</div></div>
<div id="lens" class="hidden">
 <div class="finder"></div>
 <div class="lensHead">${arrow('closeLens','退出拍照','exit')}<span id="photoLocation"></span><button id="changeZoom">1×</button></div>
 <div class="shutterBar"><button id="gridToggle" aria-pressed="true">网格</button><button id="shutter" aria-label="拍摄"></button><button id="lensAlbum">相册</button></div>
 <div id="composeHint"></div>
 <div id="photoStatus" role="status"></div>
</div>
<div id="album" class="hidden" role="dialog" aria-label="漫游相册">
 <header><h2>漫游相册</h2>${arrow('closeAlbum','关闭相册','exit')}</header>
 <div id="albumTabs"><button id="manualTab">我的照片</button><button id="journalTab">旅行纪念册</button></div>
 <div id="prints"></div>
 <div id="printView" class="hidden"><img alt="漫游留影" id="enlarged"><div><button id="backPrint">返回</button><button id="deletePrint">删除</button></div></div>
 <p id="albumNote"></p>
</div>`;
};
module.exports.paths = paths;
