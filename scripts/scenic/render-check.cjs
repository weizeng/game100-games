// Offline regression. In the same WebGL context draw each view with and
// without culling. Read pixels before the browser discards the drawing buffer.
// Run again with --no-multi to exercise the fallback for older WebViews.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const games = path.resolve(__dirname, '../../games');
const noMulti = process.argv.includes('--no-multi');

function probe() {
  const draw = sceneBatches.draw;
  const original = gl.drawArrays.bind(gl);
  const multi = gl.getExtension('WEBGL_multi_draw');
  let submitted = 0, draws = 0, checked = 0;
  gl.drawArrays = (mode, start, size) => {
    submitted += size;
    draws++;
    original(mode, start, size);
  };
  if (multi) {
    const batch = multi.multiDrawArraysWEBGL.bind(multi);
    multi.multiDrawArraysWEBGL = (mode, offsets, i, lengths, j, count) => {
      for (let k = 0; k < count; k++) submitted += lengths[j + k];
      draws++;
      batch(mode, offsets, i, lengths, j, count);
    };
  }
  const view = (paint, cull) => {
    sceneBatches.draw = cull ? draw : mesh => gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    submitted = draws = 0;
    paint();
    const pixels = new Uint8Array(cv.width * cv.height * 4);
    gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const error = gl.getError();
    if (error) throw Error('WebGL error ' + error);
    return { submitted, draws, pixels };
  };
  const compare = (name, paint) => {
    const base = view(paint, false);
    const test = view(paint, true);
    if (base.pixels.every((v,i) => v === base.pixels[i % 4])) throw Error('Blank frame: ' + name);
    const mismatch = base.pixels.findIndex((v,i) => v !== test.pixels[i]);
    if (mismatch >= 0) throw Error('Pixel mismatch at byte ' + mismatch + ' from ' + name);
    checked++;
    return { before: base.submitted, after: test.submitted, calls: test.draws };
  };
  // Keep the original three-view benchmark comparable across releases. Warm
  // shaders and the static shadow cache before counting submitted vertices.
  const y = ground(x,z);
  const views = [[x,y+1.68,z,yaw,.06], [x,y+1.68,z,yaw+2.7,.3], [x,y+22,z,yaw,-1.14]];
  let before = 0, after = 0, calls = 0;
  render(...views[0], 3);
  for (const pose of views) {
    const result = compare(pose, () => render(...pose, 3));
    before += result.before;
    after += result.after;
    calls += result.calls;
  }
  // Additional pixel comparisons outside the benchmark exercise distant
  // landmarks, steep pitches and the narrower frustum of the photo lens.
  for (const [name] of place.views) {
    compare(name, panorama);
    pickView(1);
  }
  mode = 'photo';
  const scale = gl.getUniform(program, loc.scale);
  for (const zoom of [1.5, 2]) {
    photoZoom = zoom;
    compare('photo ' + zoom, () => render(...views[0], 3));
    const actual = gl.getUniform(program, loc.scale);
    if (actual.some((v,i) => Math.abs(v-scale[i]*zoom) > .00001)) throw Error('Wrong zoom ' + zoom);
  }
  // Drive the frozen viewfinder with the same RAF callback as a real device.
  // A fresh shutter frame is required even when the preview hasn't changed.
  mode = 'walk';
  openLens();
  const preview = (label, expected) => {
    draws = 0;
    frame(last+16);
    if ((draws>0)!==expected) throw Error('Unexpected photo redraw: '+label);
  };
  preview('open', true);
  preview('idle', false);
  document.getElementById('changeZoom').click();
  preview('zoom', true);
  window.dispatchEvent(new Event('resize'));
  preview('resize', true);
  preview('idle after resize', false);
  document.getElementById('shutter').click();
  preview('shutter', true);
  if (!prints.length) throw Error('Photo was not saved');
  closeLens();
  const station=place.secret;
  [x,z]=spots[station];
  [yaw,pitch]=siteView(station);
  lastView=[x,ground(x,z)+1.68,z,yaw,pitch];
  openLens();
  if (composition()) throw Error('Wrong zoom qualified for a private seal');
  document.getElementById('changeZoom').click();
  if (!composition()) throw Error('Correct view missed a private seal');
  document.getElementById('shutter').click();
  preview('secret view', true);
  if (!secretFound) throw Error('Missing reward');
  recordArrival(station);
  if (!postcards[station]||prints.length!==2) throw Error('Manual and guided albums overlap');
  coverIndex=0;pickView(-1);
  if (coverIndex!==place.views.length) throw Error('Locked panorama');
  mode='title';compare('reward',panorama);
  return { before, after, calls, multi: !!multi, checked, measured: views.length };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    let total = 0, submitted = 0, checked = 0, measured = 0;
    for (const id of fs.readdirSync(games)) {
      const meta = path.join(games, id, 'meta.json');
      if (!fs.existsSync(meta) || JSON.parse(fs.readFileSync(meta)).series !== 'heritage3d') continue;
      const html = fs.readFileSync(path.join(games, id, 'index.html'), 'utf8');
      const page = await browser.newPage({ viewport: { width: 180, height: 320 }, offline: true });
      try {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.evaluate(noMulti => {
          window.requestAnimationFrame = () => 0;
          if (noMulti) {
            const proto = WebGLRenderingContext.prototype, get = proto.getExtension;
            proto.getExtension = function(name) {
              return name === 'WEBGL_multi_draw' ? null : get.call(this, name);
            };
          }
        }, noMulti);
        await page.setContent(html.replace('function frame(ms){', () =>
          'window.probe = ' + probe.toString() + ';function frame(ms){'));
        assert.deepEqual(errors, []);
        const result = await page.evaluate(() => window.probe());
        if (noMulti) assert.equal(result.multi, false);
        assert.ok(result.after <= result.before);
        console.log('PASS', id, result.checked, 'views,', result.before, '->', result.after,
          'vertices,', result.calls, 'calls, multi:', result.multi);
        total += result.before;
        submitted += result.after;
        checked += result.checked;
        measured += result.measured;
      } catch (error) {
        throw Error(id + ': ' + error.message);
      } finally { await page.close(); }
    }
    assert.ok(submitted > 0 && submitted < total);
    console.log(checked, 'pixel comparisons passed.');
    console.log('Vertices (' + measured + ' benchmark views)', total, '->', submitted,
      'saved', (100*(1-submitted/total)).toFixed(1)+'%');
  } finally { await browser.close(); }
})().catch(e => {console.error(e.message); process.exitCode = 1;});
