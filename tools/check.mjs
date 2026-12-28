// Run with Node.js 22+ from a checkout. Only the temporary copy is built.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {Script, createContext} from 'node:vm';

const root = resolve(import.meta.dirname, '..');
const bytes = file => readFileSync(join(root, file));
const read = file => bytes(file).toString('utf8');
const three = 'vendor/three.min.js';
const logo = 'assets/art/logotype.webp';
const licenses = ['NOTICE', 'LICENSE', 'vendor/three-LICENSE.txt'];
assert(read('LICENSE').includes('Version 2.0, January 2004') && read('LICENSE').includes('END OF TERMS AND CONDITIONS'));
assert(read('NOTICE').includes('Echoes of Ice') && read('NOTICE').includes('Apache License, Version 2.0'));
const html = read('index.html');
const css = read('style.css');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

function checkSource() {
  // The entry point uses classic scripts with shared globals. Keep the order explicit.
  const order = [
    'boot three assets core light ice-detail ground alpine evergreen winterbush flora',
    'cryo stone ember kindle effects fracture artifact cache lodge hearth landmarks',
    'spindrift snow impressions hunter mammoth caribou wolf audio calving records footing',
    'game crossing memory-trail snowdrift headwind threshold family wildlife raven encounter',
    'miniature cabinet migration ui optics sightline photo courier offering windlines flight',
    'keepsake main',
  ].join(' ').split(' ').map(name => name === 'three' ? three : 'src/' + name + '.js');
  assert.deepEqual(scripts, order, 'Check the load order in index.html');
  const files = readdirSync(join(root, 'src')).filter(f => f.endsWith('.js'));
  assert.deepEqual(scripts.filter(f => f !== three).sort(), files.map(f => 'src/' + f).sort());
  // Check our simple HTML template, including SVG references and form controls.
  const stack = [];
  const ids = new Set();
  for (const [, close, tag, attrs] of html.matchAll(/<(\/?)([\w-]+)\b([^>]*)>/g)) {
    if (close) {
      assert.equal(stack.pop(), tag, 'Unbalanced closing tag </' + tag + '>');
      continue;
    }
    const id = attrs.match(/\sid="([^"]+)"/)?.[1];
    if (id) {
      assert(!ids.has(id), 'Duplicate id #' + id);
      ids.add(id);
    }
    if (!attrs.endsWith('/') && !['meta', 'link', 'img', 'input', 'br', 'hr'].includes(tag)) stack.push(tag);
  }
  assert.deepEqual(stack, [], 'Unclosed HTML elements');
  for (const [, id] of html.matchAll(/\s(?:href="#|for="|aria-controls=")([^"]+)"/g)) {
    assert(ids.has(id), 'Unresolved HTML reference #' + id);
  }
  for (const file of scripts) {
    const code = read(file);
    new Script(code, {filename: file});
    if (file === three) continue;
    for (const [, id] of code.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g)) {
      assert(ids.has(id), file + ' refers to missing #' + id);
    }
  }
  const refs = [...html.matchAll(/\s(?:href|src)=["']([^"']+)/gi)].map(m => m[1]);
  assert.deepEqual(refs.filter(ref => !/^(#|data:)/.test(ref)), ['style.css', logo, ...scripts]);
  assert(!/@import\b/i.test(css), 'Offline CSS must not use @import');
  for (const [, url] of css.matchAll(/url\(\s*["']?([^"')\s]+)/gi)) {
    assert(/^(#|data:)/.test(url), 'External CSS dependency: ' + url);
  }
  console.log('OK  HTML references, source syntax and load order (' + scripts.length + ' scripts)');
}

function build() {
  const dir = mkdtempSync(join(tmpdir(), 'ice-echoes-'));
  try {
    for (const file of ['index.html', 'style.css', 'tools/build.mjs', ...licenses, ...scripts, logo, 'assets/sound']) {
      cpSync(join(root, file), join(dir, file), {recursive: true});
    }
    const output = join(dir, '冰原回响.html');
    const run = () => {
      execFileSync(process.execPath, ['tools/build.mjs'], {cwd: dir, timeout: 30000});
      return readFileSync(output);
    };
    const first = run();
    unlinkSync(output);
    assert(first.equals(run()), 'Two builds produced different bytes');
    console.log('OK  Two identical offline builds (' + first.length + ' bytes each)');
    return first.toString('utf8');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}

function checkBundle(bundle) {
  const compiled = new Map();
  const shell = bundle.replace(/<script>([\s\S]*?)<\/script>/gi, (_, body) => {
    const file = scripts[compiled.size];
    assert(file, 'Unexpected inline script');
    if (file !== 'src/assets.js') {
      const source = read(file);
      // The exporter drops the engine's console warning and escapes closing script tags.
      const code = file === three ? '!' + source.slice(source.indexOf('/**')) : source;
      assert(body.includes(code.replace(/<\/script/gi, '<\\/script')), 'Inline source mismatch: ' + file);
    }
    compiled.set(file, new Script(body, {filename: 'offline/' + file, displayErrors: false}));
    return '<script src="' + file + '"></script>';
  });
  assert.equal(compiled.size, scripts.length);
  const comments = [...shell.matchAll(/<!--([\s\S]*?)-->/g)].map(m => m[1]);
  for (const file of licenses) {
    const text = read(file).trim().replaceAll('--', '—');
    assert(text && comments.some(c => c.includes(text)), 'Missing license in export: ' + file);
  }
  const image = bytes(logo);
  assert.equal(image.toString('ascii', 0, 4), 'RIFF');
  assert.equal(image.readUInt32LE(4) + 8, image.length, 'Incomplete WebP image');
  assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  const restored = shell.replace('data:image/webp;base64,' + image.toString('base64'), logo)
    .replace('<style>' + css + '</style>', '<link rel="stylesheet" href="style.css">');
  const normalize = text => text.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').trim();
  assert(normalize(restored) === normalize(html), 'Export changed the HTML, CSS or logo');
  console.log('OK  Inline scripts, HTML, CSS, WebP, NOTICE and both licenses');
  return compiled;
}

function checkAudio(ctx) {
  const source = {window: {}, location: {protocol: 'http:'}};
  new Script(read('src/assets.js')).runInNewContext(source);
  const audio = source.window.iceAudio;
  const files = readdirSync(join(root, 'assets/sound')).filter(f => f.endsWith('.mp3'));
  assert.deepEqual(Object.keys(ctx.iceAudio).sort(), Object.keys(audio).sort());
  assert.deepEqual(Object.values(audio).sort(), files.map(f => 'assets/sound/' + f).sort());
  for (const [key, file] of Object.entries(audio)) {
    const mp3 = bytes(file);
    assert(mp3.toString('ascii', 0, 3) === 'ID3' || (mp3.readUInt16BE(0) & 0xffe0) === 0xffe0, file);
    assert(ctx.iceAudio[key] === 'data:audio/mpeg;base64,' + mp3.toString('base64'), 'Audio mismatch: ' + file);
  }
  console.log('OK  Source and inline audio (' + files.length + ' MP3 files)');
}

function checkGame(compiled) {
  // No browser or GPU. Exercise the real startup guard, then run selected game
  // modules with the bundled Three.js math and minimal canvas/renderer stand-ins.
  const layer = {classList: {add() {}}, querySelector: () => ({})};
  const canvas = {getContext: () => null, addEventListener() {}};
  const document = {
    getElementById: id => ({load: layer, view: canvas})[id],
    querySelector: () => canvas,
    createElement: () => ({getContext: () => ({
      createRadialGradient: () => ({addColorStop() {}}), fillRect() {},
    })}),
  };
  const ctx = createContext({document, addEventListener() {}});
  ctx.window = ctx;
  for (const script of compiled.values()) script.runInContext(ctx);
  assert.match(layer.innerHTML, /WebGL 2/);
  assert.equal(ctx.Ice, undefined);
  ctx.iceContext = {};
  ctx.THREE.WebGLRenderer = class { shadowMap = {}; };
  for (const name of ['assets', 'core', 'records', 'footing', 'crossing']) {
    compiled.get('src/' + name + '.js').runInContext(ctx);
  }
  checkAudio(ctx);
  const I = ctx.Ice;
  const {records, footing, crossing} = I;
  const save = {stage: 4, x: 0, d: 240, found: [1], fires: [], order: [2, 0, 1], song: [2]};
  I.game = {save, discovered: [1, 3], ever: false};
  const packed = records.pack();
  const result = records.unpack(packed);
  assert.equal(result.save.stage, 4);
  assert.deepEqual([...result.save.song], [2]);
  assert.deepEqual([...result.book], [1, 3]);
  const load = patch => records.unpack(JSON.stringify({...JSON.parse(packed), progress: {...save, ...patch}}));
  assert.equal(records.unpack('{'), null);
  for (const patch of [{song: [0]}, {found: [1, 1]}, {d: 490}, {stage: 6, song: save.order}]) {
    assert.equal(load(patch), null, 'Invalid journey accepted: ' + JSON.stringify(patch));
  }
  assert(load({stage: 7, d: 465, song: save.order, fires: [4, 5, 6]}).complete);

  assert(I.isLake(0, 150));
  assert.equal(I.floorY(0, 150), I.lakeY);
  for (const fps of [30, 60, 120]) {
    const g = {x: 0, d: 0, vx: 0, vd: 0, vy: 0, jump: 0, jumpBuffer: 0.1};
    footing.reset(g);
    const start = g.y;
    let peak = 0, landings = 0;
    for (let i = 0; i < fps; i++) {
      footing.launch(g, 1 / fps);
      if (footing.settle(g, 0, 0, 1 / fps)) landings++;
      peak = Math.max(peak, g.y - start);
    }
    assert(peak > 0.85 && peak < 1, 'Unexpected jump height at ' + fps + ' FPS');
    assert.equal(landings, 1);
    assert.equal(g.y, start);
    assert.equal(g.vy, 0);
  }
  const g = {scene: 'play', stage: 3, d: 150, target: {}, pin: -1, steer: 0, stick: {x: 0, y: 0}};
  crossing.start(g, true);
  crossing.steer(g, new Set());
  assert.equal(g.steer, 0, 'The guide must wait for player input');
  crossing.steer(g, new Set(['KeyW']));
  assert(g.steer > 0);
  crossing.steer(g, new Set(['KeyA']));
  assert.equal(g.steer, 0);
  assert.equal(g.followTouch, false);
  console.log('OK  WebGL fallback, saves, jump/landing and lake guidance');
}

checkSource();
checkGame(checkBundle(build()));
