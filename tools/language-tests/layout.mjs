// Responsive UI smoke tests. The gameplay fixtures here exercise the same
// rendering code as a normal journey. No changes are made to either release.
import assert from 'node:assert/strict';
import { chrome } from './chrome.mjs';

function inspect() {
  const $ = s => document.querySelector(s);
  const visible = node => node && node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const issues = [];
  function avoid(...elements) {
    const bounds = elements.filter(name => visible($(name))).map(name => {
      const box = $(name).getBoundingClientRect();
      return { name, x: box.x, y: box.y, r: box.right, b: box.bottom };
    }).filter(v => v.r - v.x > 2 && v.b - v.y > 2);
    for (const [index, a] of bounds.entries()) {
      if (a.x < -1 || a.y < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) issues.push(a.name + ' beyond viewport');
      for (const b of bounds.slice(index + 1)) {
        const w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
        const h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
        if (w > 3 && h > 3) issues.push(a.name + ' × ' + b.name + ' ' + Math.round(w) + '×' + Math.round(h));
      }
    }
  }
  if (Ice.ui.kind) {
    avoid('#sheet');
    if (Ice.ui.kind === 'end') avoid('#continue', '#sky', '#records', '#soar', '#memento', '#endTitle');
    if (Ice.ui.kind === 'journal') avoid('.counter', '.reward', '#display');
  } else if (Ice.photo.active) {
    avoid('#photograph header', '#photograph .tools', '#photoControls');
  } else if (Ice.game.scene === 'title') {
    avoid('h1', '.eng', '#menu', '#home .tools');
  } else if (Ice.game.scene === 'play') {
    avoid('#mission', '#range', '#hud .tools', '#toast', '#line', '#meters', '#standFast', '#use', '#tutorial', '#joystick', '#touch', '#echoHint');
  } else if (Ice.game.scene === 'flight') {
    avoid('.flockScore', '#flightArc', '#flightHelp', '#flightStick', '#rush', '#airHUD .tools');
  }
  for (const node of document.querySelectorAll('#inside, #sheet, #lenses, #lenses label, button, .items, .routeList, .objectText, .returnChoices, #menu, #home .titlebox')) {
    if (!visible(node)) continue;
    // The chapter tabs deliberately extend their invisible hit area by 10px.
    const gap = node.scrollWidth - node.clientWidth - (node.matches('.chapter-links button') ? 10 : 0);
    if (gap > 2) issues.push((node.id || node.className || node.innerText.slice(0, 20)) + ' overflows ' + gap + 'px');
  }
  return {
    width: innerWidth, height: innerHeight, touch: Ice.ui.touch, issues,
    modalScroll: Ice.ui.kind ? $('#sheet').scrollHeight - $('#sheet').clientHeight : 0,
  };
}

await chrome(async ({ js, until, wait, nav, size, shot, click, tap }) => {
  const game = body => js('(()=>{const I=Ice, g=I.game;' + body + '})()');
  const dimensions = [
    [390, 844], [844, 390], [320, 568], [568, 320], [768, 1024], [1024, 768],
    [375, 667], [667, 375], [800, 600, false], [1280, 720], [1366, 768], [1920, 1080],
  ];
  let total = 0;
  const issues = [];
  await size(1056, 682); await nav();
  for (const [w, h, touch = w < 1200] of dimensions) {
    const first = total;
    const sample = async (label, pause = 260) => {
      await wait(pause);
      const result = await js('(' + inspect.toString() + ')()');
      assert.deepEqual([result.width, result.height, result.touch], [w, h, touch]);
      if (result.issues.length) {
        issues.push({ w, h, label, issues: result.issues });
        console.log(w, label, result.issues);
      }
      const sampleScreen = {
        320: ['new', 'relics', 'knot', 'end'], 568: ['storm'], 800: ['storm', 'end', 'end-five'], 1024: ['end'],
      }[w] || ([390, 844, 1366].includes(w) ? ['menu', 'start', 'relics', 'photo', 'end', 'flight'] : []);
      if (result.issues.length || sampleScreen.includes(label)) {
        await shot('layout-' + w + '-' + label);
      }
      total++;
    };
    await size(w, h, touch);
    await game(`I.reset();I.scene('title');g.ever=false;g.save=null;I.ui.titleUpdate()`);
    await sample('new', 620);
    await game(`g.ever=true;g.save={stage:5,d:320,x:4};I.ui.titleUpdate()`);
    await sample('menu', 620);
    await click('#options'); await sample('settings'); await tap('Escape');
    await game('I.start()'); await sample('start', 1240);
    await game(`I.reset({stage:1,d:53.86,x:-3.72});I.scene('play')`);
    await sample('knot', 480);
    assert.match(await js('document.querySelector("#use").innerText'), /to untie the frozen knot/);
    await tap('KeyM'); await sample('clues'); await tap('Escape');
    await game(`I.reset({stage:5,d:338.3,x:-8.9,warmth:33,guarded:true,song:[0,1,2]});I.scene('play');I.log('The wind bites. Call the calf close for warmth.',4)`);
    await sample('storm', 460);
    await game(`I.reset({stage:2,d:69.86,x:-8.1,pitch:.1});I.scene('play');I.wolfBegin();
      Object.assign(g.encounter,{state:'threat',window:14.4,elapsed:4.4,t:.68});
      Object.assign(g.cub,{x:-6.3,d:70.74})`);
    await sample('wolf', 610);
    await tap('Escape'); await sample('pause'); await tap('Escape');
    await tap('KeyP'); await sample('photo'); await tap('Escape');
    await game(`I.reset({x:-1,d:458,stage:7,guarded:true,fires:[4,5,6],song:[0,1,2],found:[0,1,2,3,4,5],won:true});
      I.scene('play');I.ui.journal(1)`);
    await sample('relics');
    await click('#journeyMap'); await sample('map'); await tap('Escape');
    await game('I.ui.end()'); await until('Ice.game.codaT>1.35'); await sample('end');
    await game('g.found=[0,1,2,3,4];I.ui.end()'); await until('Ice.game.codaT>1.35'); await sample('end-five');
    await click('#soar'); await sample('invite');
    await click('#takeWing'); await sample('flight', 565);
    await tap('Escape'); await sample('air-pause'); await click('#flyExit');
    await click('#endTitle');
    console.log(w + ' × ' + h, '·', touch ? 'touch' : 'desktop', '·', total - first, 'screens');
  }
  console.log(total, 'screen checks ·', issues.length, 'with issues');
  assert.deepEqual(issues, []);
});
