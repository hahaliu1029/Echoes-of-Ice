// Cross-language saves are downloaded by the real UI and imported via the file
// input. This suite seeds specific game states. journey.mjs uses input only.
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chrome } from './chrome.mjs';

const source = await readFile(new URL('../../冰原回响.html', import.meta.url), 'utf8');
const english = await readFile(new URL('../../Echoes-of-Ice-en.html', import.meta.url), 'utf8');
const assets = html => html.match(/data:(?:audio\/mpeg|image\/webp);base64,[A-Za-z0-9+/=]+/g);
const cnAssets = assets(source);
assert(cnAssets.length > 1);
assert.deepEqual(assets(english), cnAssets, 'Embedded audio or painted title changed');
assert(!/\p{Script=Han}/u.test(english));
assert(!/<script\b[^>]+src=|<link\s+rel="stylesheet"/i.test(english));
assert(source.includes('<!-- Echoes of Ice') && source.includes('Version 2.0, January 2004') && source.includes('<!-- Three.js license'));
assert.equal(english.slice(english.indexOf('<!-- Echoes of Ice')), source.slice(source.indexOf('<!-- Echoes of Ice')));
console.log('Static checks passed ·', cnAssets.length, 'embedded assets match');

await chrome(async ({ cmd, js, until, wait, nav, size, shot, click, tap, downloads }) => {
  const game = body => js('(()=>{const I=Ice, g=I.game;' + body + '})()');
  const load = async name => {
    const { root } = await cmd('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#pickSlot' });
    await cmd('DOM.setFileInputFiles', { files: [join(downloads, name)], nodeId });
    await wait(200);
  };
  const downloaded = async pattern => {
    for (let n = 0; n < 85; n++) {
      const filename = (await readdir(downloads)).find(x => pattern.test(x));
      if (filename) return { filename, bytes: await readFile(join(downloads, filename)) };
      await wait(150);
    }
    throw Error('No download matching ' + pattern);
  };
  const saveSummary = bytes => {
    const { format, version, progress, book } = JSON.parse(bytes.toString());
    const { stage, found, pin, song, order, heard, guarded } = progress;
    return { format, version, stage, found, pin, song, order, heard, guarded, book };
  };
  const dimensions = bytes => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  const archive = async () => { await click('#setting'); await click('#archive'); };
  const restored = async previous => {
    const mergedBook = [...new Set([...previous, 0, 1, 4])];
    await until('!Ice.game.paused && Ice.game.stage===4 && Ice.game.pin===3 && Ice.game.heard');
    assert.deepEqual(await game('return [g.song,g.order,g.found,g.discovered]'), [[1, 0], [1, 0, 2], [0, 1], mergedBook]);
  };

  await size(1180, 760);
  await nav('冰原回响.html');
  await game(`I.reset({stage:4,x:-3.1,d:262.44,pin:3,order:[1,0,2],song:[1,0],heard:true,playTime:117.14,guarded:true,found:[0,1]});
    I.scene('play');g.discovered=[0,1,4];I.ui.pause()`);
  await archive(); await click('#backup');
  const cn = await downloaded(/^冰原回响-.*\.json$/);
  console.log('Chinese save downloaded', cn.filename);
  await nav();
  assert.equal(await js('document.documentElement.lang'), 'en');
  assert.equal(await js('document.title'), 'Echoes of Ice');
  await click('#options');
  assert.deepEqual(await js('Array.from(document.querySelector("select[data-key=comfort]").options,o=>o.text)'), ['On', 'Off']);
  await click('#archive');
  const existing = await game('return I.records.pack()');
  const oldEnglishBook = await game('return g.discovered');
  const bad = JSON.parse(cn.bytes.toString());
  bad.progress.song = [0, 8];
  await writeFile(join(downloads, 'invalid.json'), JSON.stringify(bad));
  await load('invalid.json');
  await until('document.querySelector(".fileStatus").textContent.includes("JSON")');
  await load(cn.filename); await until('Ice.ui.kind==="loadSlot"');
  await click('#keep'); await until('Ice.ui.kind==="archive"');
  assert.equal(await game('return I.records.pack()'), existing);
  await load(cn.filename); await click('#restore'); await restored(oldEnglishBook);
  await wait(750); await shot('restored');
  await tap('Escape'); await archive(); await click('#backup');
  const en = await downloaded(/^Echoes-of-Ice-.*\.json$/);
  assert.deepEqual(saveSummary(en.bytes), saveSummary(cn.bytes));
  console.log('English save downloaded', en.filename, '· rejected invalid data, cancelled safely and restored original');
  await tap('Escape'); await tap('Escape'); await tap('Escape');
  await tap('KeyP'); await until('Ice.photo.active');
  await tap('KeyB'); await tap('KeyG');
  assert.equal(await js('document.querySelector("#photoFormat b").textContent'), '9∶16');
  assert.equal(await js('document.querySelector("#guides").hidden'), false);
  await tap('KeyH'); await until('document.querySelector("#photograph").classList.contains("hiddenControls")');
  await tap('Enter');
  const portrait = await downloaded(/^Echoes-of-Ice-Blue Ice Cave-.*\.png$/);
  assert.deepEqual(dimensions(portrait.bytes), [1440, 2560]);
  await tap('Escape'); await until('!Ice.photo.active');
  console.log('Photo Mode · 9∶16 PNG downloaded at 1440 × 2560');
  await game(`I.reset({stage:7,guarded:true,x:-1,d:458,order:[0,1,2],song:[0,1,2],fires:[4,5,6],
    walkDist:736,playTime:492.762,found:[0,1,3,4,5],won:true});I.scene('play');I.save();I.ui.end()`);
  await until('Ice.ui.kind==="end" && Ice.game.codaT>1.56');
  await shot('end-five');
  assert.match(await js('document.querySelector(".codaHint").textContent'), /one more relic to/);
  const frameState = () => game('return [g.stage,g.walkDist,g.found,g.playTime,I.renderer.domElement.width,I.renderer.domElement.height,I.camera.aspect,I.records.pack()]');
  const before = await frameState();
  await click('#memento');
  const keepsake = await downloaded(/^Echoes-of-Ice-Reunion-736m\.png$/);
  assert.deepEqual(dimensions(keepsake.bytes), [2560, 1440]);
  assert.deepEqual(await frameState(), before);
  assert.equal(await game('return I.renderer.getContext().getError()'), 0);
  console.log('Keepsake · 2560 × 1440 PNG · camera and save intact');
  if (process.argv.includes('--shots')) {
    const { pathToFileURL } = await import('node:url');
    const url = pathToFileURL(join(downloads, keepsake.filename)).href;
    await size(1024, 576);
    await cmd('Page.navigate', { url });
    await until('document.images.length===1 && document.images[0].naturalWidth===2560');
    await shot('keepsake');
  }
  await nav('冰原回响.html');
  await click('#options'); await click('#archive'); await load(en.filename);
  const oldChineseBook = await game('return g.discovered');
  await click('#restore'); await restored(oldChineseBook);
  console.log('Chinese → English → Chinese round trip preserved puzzle, marker, discoveries and relics.');
  await size(390, 844, true); await nav();
  await click('#newGame', true); await click('#confirm', true);
  await until('Ice.game.scene==="play" && Ice.game.stage===0 && Ice.ui.touch');
  await wait(1270); await shot('touch-start');
  await click('#use', true);
  await until('Ice.game.stage===1'); await wait(550); await shot('touch-tracks');
  await click('#album', true); await click('#journeyMap', true);
  await until('document.querySelectorAll("[data-camp]").length===6');
  await shot('touch-map');
  console.log('Touch events · new journey, call, journal and map');
});
