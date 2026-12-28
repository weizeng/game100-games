(() => {
  const gameId = /^\/games\/([a-z0-9][a-z0-9-]{0,63})\/?$/.exec(location.pathname)?.[1];
  if (!gameId || document.getElementById('game100-web-tools')) return;

  function applyWebLook() {
    const inline = [...document.head.querySelectorAll('script:not([src])')].find(script =>
      /^\s*var config = \{.*"category":/m.test(script.textContent));
    const configText = inline?.textContent.match(/^\s*var config = (\{.*\});\s*$/m)?.[1];
    if (!configText) return;
    let config;
    try { config = JSON.parse(configText); } catch { return; }
    if (config.id !== gameId || config.category === '3D 空间') return;

    const genre = {
      '街机动作': 'action', '射击': 'action', '跑酷跳跃': 'action',
      '节奏音乐': 'rhythm', '经典重温': 'tabletop', '棋牌对战': 'tabletop',
      '卡牌构筑': 'tabletop', '科学实验': 'lab', '金融益智': 'lab',
      '塔防策略': 'garden', '益智解谜': 'puzzle', '消除合成': 'puzzle',
      '休闲模拟': 'simulation',
    }[config.category] || 'puzzle';
    document.documentElement.dataset.game100WebLook = genre;
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = '/assets/game-visuals.css';
    document.head.append(stylesheet);

    const toast = document.querySelector('body > #toast');
    if (toast && getComputedStyle(toast).position === 'static') toast.classList.add('web-message');
    document.addEventListener('DOMContentLoaded', () => illustrateStart(config, genre), { once: true });
    polishStage(window.GameUI?.fx, genre);
  }

  // Paint once, off the playfield. Some games use document.querySelector('canvas') for input.
  function illustrateStart(config, genre) {
    const emblems = document.querySelectorAll('.ui-panel > .ui-emblem');
    if (!emblems.length) return;
    const themes = {
      action: ['#23386e', '#64baf0', '#ff9c58', 'pilot'],
      rhythm: ['#382560', '#db77cb', '#81ecf5', 'studio'],
      garden: ['#146055', '#a6de87', '#ffcd56', 'leaf'],
      tabletop: ['#693f50', '#eb9561', '#ffdb83', 'crown'],
      puzzle: ['#383f78', '#a9a5f6', '#ffcf82', 'cat'],
      simulation: ['#854755', '#ffb889', '#ffdf8e', 'cat'],
      lab: ['#17476b', '#53cccb', '#cefc94', 'robot'],
    };
    const [shade, light, accent, role] = themes[genre];
    const art = document.createElement('canvas');
    art.width = 640;
    art.height = 224;
    const pen = art.getContext('2d');
    if (!pen) return;
    pen.scale(2.5, 2.5);
    const sky = pen.createLinearGradient(0, 0, 0, 90);
    sky.addColorStop(0, shade);
    sky.addColorStop(1, light);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 256, 90);
    function oval(x, y, rx, ry, fill) {
      pen.fillStyle = fill;
      pen.beginPath();
      pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      pen.fill();
    }
    function box(x, y, w, h, r, fill) {
      pen.beginPath();
      pen.roundRect(x, y, w, h, r);
      pen.fillStyle = fill;
      pen.fill();
    }
    const seed = [...config.id].reduce((n, letter) => (n * 31 + letter.charCodeAt(0)) >>> 0, 0);
    for (let i = 1; i <= 24; i++) {
      const x = (i * 71 + seed) % 256;
      const y = (i * 29 + (seed >>> 5)) % 55;
      oval(x, y, i % 3 ? .7 : 1.5, i % 3 ? .7 : 1.5, '#ffffff91');
    }
    oval(197, 25, 15, 15, '#fff8ce55');
    if (role === 'studio' || role === 'pilot' || role === 'robot') {
      for (let i = 0; i < 22; i++) {
        const y = 39 + ((seed >>> (i % 22)) % 32);
        box(i * 12, y, 11, 54, 2, shade + 'ad');
        box(i * 12 + 3, y + 4, 5, 2, 1, light);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        oval(i * 55, 92, 53, 24 + (seed >>> (i * 4)) % 25, shade + '85');
      }
    }
    oval(125, 100, 186, 32, shade);
    const ink = '#142339';
    const trim = '#fff1cd';
    // Match the lead to the game's subject. Abstract puzzles and labs use the guide.
    const characters = [
      [/花园保卫战/, 'sunflower'], [/企鹅|🐧/, 'penguin'], [/雪怪/, 'yeti'],
      [/滑雪|⛷/, 'skier'], [/攀岩|攀登|峡谷|爬塔/, 'climber'], [/🐸|青蛙/, 'frog'],
      [/🐟|🐠|鱼群|捕鱼|钓鱼/, 'fish'], [/章鱼|🐙/, 'octopus'], [/🦀|螃蟹/, 'crab'],
      [/鸭|🐤/, 'duck'], [/幽灵|幽魂|鬼影|👻/, 'ghost'], [/猫|🐱/, 'cat'],
      [/直升机|🚁/, 'copter'], [/🛸|飞碟/, 'ufo'], [/战机|飞机|空战|✈/, 'starfighter'],
      [/星际|星球|星空|宇宙|太空|🚀|🛰|🪐/, 'astronaut'], [/🚢|战舰|帆船|海战/, 'boat'],
      [/🚗|赛车|飙车|停车|出租车|🏎/, 'bumperCar'], [/弓箭|射手|🏹|牌阵围城/, 'archer'],
      [/法师|魔法|符文|符链|铸牌|🔮/, 'voidMage'], [/城堡|王格|🏰/, 'castle'],
      [/怪物|👾|恶魔|怪兽|👹/, 'monster'],
    ];
    const subject = characters.find(([pattern]) => pattern.test(config.name + config.icon))?.[1];
    if (subject === 'sunflower') {
      box(93, 50, 7, 32, 3, '#8ed149');
      oval(85, 72, 12, 5, '#b4e36a');
      oval(109, 69, 12, 5, '#83cf53');
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        oval(96 + 22 * Math.cos(angle), 38 + 22 * Math.sin(angle), 8, 8, '#ffce3a');
      }
      oval(96, 38, 19, 19, '#ffad42');
      oval(96, 38, 17, 17, '#fff0a1');
      oval(90, 36, 2, 3, ink);
      oval(102, 36, 2, 3, ink);
      pen.strokeStyle = '#7e4024';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(96, 41, 5, .25, Math.PI - .25);
      pen.stroke();
    } else if (subject && window.GameUI?.sprites?.[subject]) {
      pen.save();
      pen.translate(94, 48);
      if (subject === 'archer') pen.scale(1.45, 1.45);
      window.GameUI.sprites[subject](pen, 0, 0, 26, { color: accent });
      pen.restore();
    } else {
      const coat = pen.createLinearGradient(0, 16, 0, 72);
      coat.addColorStop(0, '#fffce5');
      coat.addColorStop(1, accent);
      oval(97, 83, 40, 4, '#1119337a');
      box(75, 57, 44, 25, 10, ink);
      box(78, 58, 38, 22, 9, coat);
      box(94, 67, 8, 9, 3, shade);
      if (role === 'cat') {
        for (const x of [73, 110]) {
          box(x, 12, 13, 23, 6, ink);
          box(x + 3, 15, 7, 19, 3, accent);
        }
      } else if (role === 'leaf') {
        oval(90, 16, 11, 6, '#c7ee69');
        oval(106, 12, 8, 8, '#8fda50');
      } else if (role === 'crown') {
        for (const x of [82, 94, 106]) box(x, x === 94 ? 7 : 12, 8, 16, 3, accent);
      } else {
        box(94, 10, 4, 16, 2, ink);
        oval(96, 10, 5, 5, accent);
      }
      box(66, 19, 62, 46, 20, ink);
      box(69, 22, 56, 40, 18, coat);
      box(75, 30, 47, 27, 13, ink);
      box(81, 33, 28, 3, 2, '#ffffff29');
      for (const x of [89, 108]) {
        oval(x, 43, 3.2, 5, '#c4ffff');
        oval(x + 1, 41, 1.5, 1.5, 'white');
      }
      if (role === 'studio' || role === 'pilot') {
        for (const x of [62, 122]) {
          box(x, 34, 11, 21, 5, ink);
          box(x + 2, 36, 7, 16, 4, accent);
        }
      }
      oval(111, 25, 6, 1.5, '#fffdf6');
      oval(76, 69, 8, 7, ink);
      oval(76, 68, 6, 5, trim);
      oval(126, 62, 11, 7, ink);
      oval(126, 61, 9, 5, trim);
    }
    oval(160, 71, 25, 4, '#10182b55');
    oval(160, 44, 28, 28, '#fff8dc40');
    oval(160, 44, 25, 25, '#fff6e1');
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '34px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
    pen.fillStyle = ink;
    pen.fillText(config.icon, 160, 45, 43);
    const url = art.toDataURL();
    for (const emblem of emblems) {
      const image = new Image();
      image.alt = '';
      image.src = url;
      image.className = 'web-portrait';
      emblem.replaceChildren(image);
    }
  }

  function polishStage(fx, genre) {
    if (!fx?.on || typeof fx.stage !== 'function') return;
    const palettes = {
      action: ['#729ccd', '#091429'], rhythm: ['#af72c1', '#1a102d'],
      tabletop: ['#d7ae78', '#35251d'], lab: ['#67c0c0', '#071f29'],
      garden: ['#a8ce82', '#173b2e'], puzzle: ['#b298db', '#231d3e'],
      simulation: ['#dfa17b', '#39271f'],
    };
    const [lift, edge] = palettes[genre];
    const renders = new Map();
    const defaultStage = fx.stage;
    const defaultOrb = fx.orb;

    fx.stage = function (ctx, width, height, top, bottom) {
      defaultStage.call(this, ctx, width, height, top, bottom);
      if (width < 50 || height < 50) return;
      const key = width + 'x' + height;
      let layer = renders.get(key);
      if (!layer) {
        if (renders.size >= 6) renders.clear();
        layer = document.createElement('canvas');
        layer.width = width;
        layer.height = height;
        const brush = layer.getContext('2d');
        const wash = brush.createRadialGradient(width * .32, height * .16, 0, width * .46, height * .39, Math.max(width, height) * .75);
        wash.addColorStop(0, lift + '24');
        wash.addColorStop(.64, lift + '00');
        wash.addColorStop(1, edge + '26');
        brush.fillStyle = wash;
        brush.fillRect(0, 0, width, height);
        if (genre === 'lab' || genre === 'tabletop') {
          brush.strokeStyle = lift + '13';
          brush.lineWidth = .8;
          brush.strokeRect(7.5, 7.5, width - 15, height - 15);
        }
        renders.set(key, layer);
      }
      ctx.drawImage(layer, 0, 0, width, height);
    };
    if (typeof defaultOrb === 'function') {
      fx.orb = function (ctx, x, y, radius, color) {
        defaultOrb.call(this, ctx, x, y, radius, color);
        if (radius < 8 || radius > 40) return;
        ctx.save();
        ctx.lineWidth = Math.min(1.2, radius * .09);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#09132644';
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle = '#fffff260';
        ctx.beginPath();ctx.arc(x,y,radius-ctx.lineWidth,Math.PI*1.06,Math.PI*1.52);ctx.stroke();
        ctx.restore();
      };
    }
  }

  applyWebLook();

  const favoriteKey = 'game100-web-favorites';
  const recentKey = 'game100-web-recent';
  const positionKey = 'game100-web-menu-position';
  const feedbackTypes = [
    ['pin_recommend', '我要置顶 / 强烈推荐'],
    ['love_more', '好玩，求升级 / 变体'],
    ['not_fun', '游戏不好玩'],
    ['crash_black', '闪退 / 黑屏'],
    ['stuck', '玩法卡死'],
    ['visual', '画面异常'],
    ['ugly_visual', '画面丑陋'],
    ['rough_character', '角色不精细'],
    ['bad_audio', '音效不好'],
    ['controls', '操作不顺手 / 太难'],
    ['hard_to_find', '找不到游戏'],
    ['other', '其他'],
  ];

  const host = document.createElement('div');
  host.id = 'game100-web-tools';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + styles() + '</style>' + [
    '<button id="toggle" class="toggle" type="button" aria-label="游戏菜单" aria-controls="menu" aria-expanded="false" title="游戏菜单，可拖动">',
    '<span aria-hidden="true">☰</span><span class="toggle-label">游戏菜单</span></button>',
    '<div id="scrim" hidden></div>',
    '<nav id="menu" aria-label="游戏操作" hidden>',
    '<a href="/">返回首页</a>',
    '<button id="random" type="button">随机下一款</button>',
    '<button id="restart" type="button">重开本局</button>',
    '<button id="favorite" type="button" aria-pressed="false">收藏游戏</button>',
    '<button id="feedback" type="button">反馈 / 推荐</button>',
    '<p id="menu-status" role="status"></p>',
    '</nav>',
    '<dialog id="feedback-dialog" aria-labelledby="feedback-title">',
    '<form id="feedback-form">',
    '<div class="dialog-head"><h2 id="feedback-title">反馈与推荐</h2>',
    '<button id="close-feedback" type="button" aria-label="关闭反馈">×</button></div>',
    '<p id="feedback-game"></p>',
    '<fieldset><legend>选择反馈类型</legend><div id="feedback-types"></div></fieldset>',
    '<label class="message-label" for="feedback-message">补充说明（选填）</label>',
    '<textarea id="feedback-message" rows="3" maxlength="1000" placeholder="例如在哪一关、做了什么操作"></textarea>',
    '<p class="notice">反馈按公开问题处理，请勿填写个人信息。</p>',
    '<p id="feedback-status" role="status" aria-live="polite"></p>',
    '<button id="send-feedback" class="primary" type="submit" disabled>提交反馈</button>',
    '</form></dialog>',
  ].join('');
  document.body.append(host);

  const element = id => root.getElementById(id);
  const toggle = element('toggle');
  const menu = element('menu');
  const scrim = element('scrim');
  const favorite = element('favorite');
  const random = element('random');
  const dialog = element('feedback-dialog');
  const form = element('feedback-form');
  const send = element('send-feedback');
  const feedbackStatus = element('feedback-status');
  let category = '';
  let sending = false;
  let lastFeedback = 0;

  function readList(storage, key) {
    try {
      const values = JSON.parse(window[storage].getItem(key) || '[]');
      return Array.isArray(values) ? values.filter(value => typeof value === 'string') : [];
    } catch { return []; }
  }

  function readPosition() {
    try {
      const position = JSON.parse(sessionStorage.getItem(positionKey) || 'null');
      if (position && Number.isFinite(position.top)) {
        return { top: position.top, side: position.side === 'left' ? 'left' : 'right' };
      }
    } catch {}
    return { top: null, side: 'right' };
  }

  const position = readPosition();
  const dock = document.querySelector('html[data-game100-web-look] .wrap > .topbar:has(> .tools)');
  if (dock && position.top === null) {
    dock.classList.add('web-dock');
    if (window.ResizeObserver) new ResizeObserver(() => {
      if (!drag) placeToggle();
    }).observe(dock);
  }
  let drag;
  let moved = false;

  function placeToggle() {
    if (dock && position.top === null && innerWidth <= 580 && dock.offsetHeight) {
      const bounds = dock.getBoundingClientRect();
      host.style.right = Math.max(8, innerWidth - bounds.right + 5) + 'px';
      host.style.top = Math.max(6, bounds.top + (bounds.height - toggle.offsetHeight) / 2) + 'px';
      return;
    }
    host.style.left = position.side === 'left' ? '8px' : 'auto';
    host.style.right = position.side === 'right' ? '8px' : 'auto';
    host.style.top = Math.max(8, Math.min(position.top ?? Math.min(96, innerHeight * .13), innerHeight - toggle.offsetHeight - 8)) + 'px';
  }

  function placeMenu() {
    const box = toggle.getBoundingClientRect();
    const below = innerHeight - box.bottom;
    const above = box.top;
    const opensAbove = below < 330 && above > below;
    menu.classList.toggle('above', opensAbove);
    menu.style.maxHeight = Math.max(88, (opensAbove ? above : below) - 18) + 'px';
    host.dataset.side = position.side;
  }

  function showMenu(open, restoreFocus = false) {
    menu.hidden = scrim.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      element('menu-status').textContent = '';
      updateFavorite();
      placeMenu();
      menu.querySelector('a').focus();
    } else if (restoreFocus) {
      toggle.focus();
    }
  }

  function updateFavorite() {
    const saved = readList('localStorage', favoriteKey).includes(gameId);
    favorite.textContent = saved ? '已收藏 · 点击取消' : '收藏游戏';
    favorite.setAttribute('aria-pressed', String(saved));
  }

  function rememberGame() {
    const recent = readList('sessionStorage', recentKey).filter(id => id !== gameId);
    try { sessionStorage.setItem(recentKey, JSON.stringify([gameId, ...recent].slice(0, 10))); } catch {}
  }

  function clampDrag(event) {
    const width = toggle.offsetWidth;
    const height = toggle.offsetHeight;
    const left = Math.min(innerWidth - width - 8, Math.max(8, drag.left + event.clientX - drag.x));
    const top = Math.min(innerHeight - height - 8, Math.max(8, drag.top + event.clientY - drag.y));
    host.style.right = 'auto';
    host.style.left = left + 'px';
    host.style.top = top + 'px';
  }

  toggle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const bounds = toggle.getBoundingClientRect();
    moved = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: bounds.left, top: bounds.top };
  });
  toggle.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
    if (!moved) {
      moved = true;
      toggle.setPointerCapture(event.pointerId);
      showMenu(false);
    }
    clampDrag(event);
  });
  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    if (!moved) return;
    const bounds = toggle.getBoundingClientRect();
    dock?.classList.remove('web-dock');
    position.top = bounds.top;
    position.side = bounds.left + bounds.width / 2 < innerWidth / 2 ? 'left' : 'right';
    placeToggle();
    try { sessionStorage.setItem(positionKey, JSON.stringify(position)); } catch {}
  }
  toggle.addEventListener('pointerup', finishDrag);
  toggle.addEventListener('pointercancel', finishDrag);
  toggle.addEventListener('pointerleave', () => { if (!moved) drag = null; });
  toggle.addEventListener('click', event => {
    if (moved && event.detail !== 0) {
      moved = false;
      return;
    }
    showMenu(menu.hidden, !menu.hidden);
  });
  scrim.addEventListener('click', () => showMenu(false, true));
  window.addEventListener('resize', () => {
    placeToggle();
    if (!menu.hidden) placeMenu();
  });
  placeToggle();
  rememberGame();

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      showMenu(false, true);
    }
    event.stopPropagation();
  });
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'click', 'touchstart', 'touchend', 'keyup']) {
    root.addEventListener(type, event => event.stopPropagation());
  }

  element('restart').addEventListener('click', () => location.reload());
  favorite.addEventListener('click', () => {
    const saved = new Set(readList('localStorage', favoriteKey));
    const remove = saved.delete(gameId);
    if (!remove) saved.add(gameId);
    try {
      localStorage.setItem(favoriteKey, JSON.stringify([...saved]));
      updateFavorite();
      element('menu-status').textContent = remove ? '已取消收藏' : '已收藏，可在首页游戏库查看。';
    } catch {
      element('menu-status').textContent = '浏览器存储不可用。';
    }
  });

  random.addEventListener('click', async () => {
    random.disabled = true;
    try {
      const response = await fetch('/catalog.json');
      if (!response.ok) throw new Error('Catalog unavailable');
      const { games } = await response.json();
      const available = games.filter(game => game.id !== gameId && /^[a-z0-9][a-z0-9-]{0,63}$/.test(game.id));
      const recent = new Set(readList('sessionStorage', recentKey));
      const fresh = available.filter(game => !recent.has(game.id));
      const pool = fresh.length ? fresh : available;
      if (!pool.length) {
        element('menu-status').textContent = '暂时没有其他游戏可切换。';
        return;
      }
      const next = pool[Math.floor(Math.random() * pool.length)];
      location.assign('/games/' + next.id + '/');
    } catch {
      element('menu-status').textContent = '游戏列表加载失败，请重试。';
    } finally {
      random.disabled = false;
    }
  });

  element('feedback-game').textContent = document.title.trim() || gameId;
  for (const [id, text] of feedbackTypes) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'feedback-type';
    radio.value = id;
    const chip = document.createElement('span');
    chip.textContent = text;
    label.append(radio, chip);
    element('feedback-types').append(label);
  }
  element('feedback-types').addEventListener('change', event => {
    category = event.target.value;
    feedbackStatus.textContent = '';
    send.disabled = sending || !category;
  });
  element('feedback').addEventListener('click', () => {
    showMenu(false);
    dialog.showModal();
  });
  element('close-feedback').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => toggle.focus());

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !category) return;
    if (Date.now() - lastFeedback < 8000) {
      feedbackStatus.textContent = '请稍等几秒再提交。';
      return;
    }
    sending = true;
    send.disabled = true;
    feedbackStatus.textContent = '正在发送…';
    const message = element('feedback-message');
    const types = form.querySelector('fieldset');
    message.disabled = types.disabled = true;
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, category, message: message.value.trim() }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error('Feedback rejected');
      lastFeedback = Date.now();
      form.reset();
      category = '';
      feedbackStatus.textContent = '已收到，谢谢反馈。';
    } catch {
      feedbackStatus.textContent = '发送失败，内容已保留，请重试。';
    } finally {
      sending = false;
      message.disabled = types.disabled = false;
      send.disabled = !category;
    }
  });

  function styles() {
    return [
      ':host{all:initial;position:fixed;right:8px;top:84px;z-index:2147483000;color-scheme:dark;color:#f6f3ed;font:14px/1.5 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;--ink:#f6f3ed;--gold:#f8dca4;--panel:#19283b;--line:#485b74;--muted:#c3cddc}',
      '*,*::before,*::after{box-sizing:border-box}',
      'button,a,textarea{font:inherit;color:inherit}button,a{cursor:pointer}button{background:none;border:0}a{text-decoration:none}button:disabled{opacity:.55;cursor:default}',
      '[hidden]{display:none!important}',
      ':is(a,button,textarea):focus-visible,input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}',
      '.toggle{position:relative;z-index:2;display:flex;align-items:center;justify-content:center;gap:7px;min-width:44px;height:44px;padding-inline:10px;border:1px solid #78869a;border-radius:12px;background:#162338ef;color:var(--gold);font-weight:750;box-shadow:0 3px 12px #0004;touch-action:none;user-select:none}',
      '.toggle-label{display:none}@media(min-width:720px){.toggle-label{display:inline}}',
      '#scrim{position:fixed;inset:0;z-index:0;background:#080d1852}',
      'nav{position:absolute;z-index:1;top:52px;right:0;width:184px;padding:7px;border:1px solid var(--line);border-radius:13px;background:var(--panel);box-shadow:0 10px 32px #0007;overflow:auto}',
      ':host([data-side="left"]) nav{right:auto;left:0}nav.above{top:auto;bottom:52px}',
      'nav :is(a,button){display:flex;align-items:center;width:100%;min-height:44px;padding:7px 10px;border-radius:7px;text-align:left;font-weight:650}',
      'nav :is(a,button):hover{background:#2c415f;color:var(--gold)}nav [aria-pressed="true"]{color:var(--gold)}',
      '#menu-status,#feedback-status{margin:0;color:var(--gold);font-size:13px}#menu-status:not(:empty){padding:4px 10px}',
      'dialog{width:min(460px,calc(100vw - 28px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:18px;border:1px solid var(--line);border-radius:15px;background:var(--panel);color:var(--ink);box-shadow:0 18px 60px #0008;overflow:auto}',
      'dialog::backdrop{background:#080d18b0}.dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
      'h2{margin:0;font-size:20px}.dialog-head button{min-width:44px;min-height:44px;font-size:23px}',
      '#feedback-game{margin:0 0 12px;color:var(--muted);overflow-wrap:anywhere}',
      'fieldset{border:0;margin:0 0 12px;padding:0;min-width:0}legend,.message-label{margin-bottom:6px;font-weight:690}',
      '#feedback-types{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#feedback-types label{position:relative;cursor:pointer}',
      '#feedback-types input{position:absolute;width:1px;height:1px;opacity:0}',
      '#feedback-types span{display:flex;align-items:center;min-height:44px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:#22364e}',
      '#feedback-types input:checked+span{color:#272015;background:var(--gold);border-color:var(--gold);font-weight:750}',
      'textarea{display:block;width:100%;min-height:68px;margin-top:5px;padding:8px;border:1px solid var(--line);border-radius:8px;background:#112034;resize:vertical}',
      'textarea::placeholder,.notice{color:var(--muted)}.notice{margin:7px 0;font-size:13px}',
      '.primary{width:100%;min-height:44px;margin-top:10px;border-radius:8px;background:var(--gold);color:#282016;font-weight:750}',
    ].join('');
  }
})();
