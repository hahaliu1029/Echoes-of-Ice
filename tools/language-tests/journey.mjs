// Real keyboard and mouse events from a fresh profile. The page calls in this
// test read the player's state and on-screen text, never set game state.
// Route coordinates follow the reference run in tools/journey.js.
import assert from 'node:assert/strict';
import { chrome } from './chrome.mjs';

await chrome(async ({ cmd, js, until, wait, nav, size, shot, key, tap, click }) => {
  const started = Date.now();
  const state = () => js(`(() => {
    const { x, d, yaw, stage, near, playTime, freeze, fail, paused, line, fires, song } = Ice.game;
    return { x, d, yaw, stage, near: near?.tag, playTime, freeze, fail, paused, line, fires, song };
  })()`);
  const mark = async label => {
    const g = await state();
    console.log(label, '· chapter', g.stage, '·', Math.round(g.playTime), 's ·', g.line || '');
    assert.equal(g.fail, 0);
    await shot('run-' + label);
  };
  const look = async (x, d, g) => {
    const delta = Math.atan2(x - g.x, d - g.d) - g.yaw;
    const dx = Math.atan2(Math.sin(delta), Math.cos(delta)) / .0047;
    if (Math.abs(dx) < 1.15) return;
    const left = (width - dx) / 2, y = .45 * height, n = Math.ceil(Math.abs(dx) / 110);
    const drag = (type, x) => cmd('Input.dispatchMouseEvent', {
      type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1,
    });
    await drag('mousePressed', left);
    for (let j = 1; j <= n; j++) await drag('mouseMoved', left + dx * j / n);
    await drag('mouseReleased', left + dx);
  };
  const go = async (x, d, stop = 1.5, run = true, retries = 2) => {
    const distance = g => Math.hypot(x - g.x, d - g.d);
    let g = await state();
    if (distance(g) <= stop) return;
    const deadline = Date.now() + 12000 + distance(g) * 790;
    await look(x, d, g);
    if (run) await key('ShiftLeft', true);
    await key('KeyW', true);
    try {
      while (Date.now() < deadline) {
        g = await state();
        if (g.freeze || g.paused) throw Error('Interrupted ' + JSON.stringify(g));
        if (distance(g) < stop) break;
        // Let go of sprint before a precise approach to a narrow ledge.
        if (run && stop < 1.3 && distance(g) < 3.2) {
          await key('ShiftLeft', false);
          run = false;
        }
        const a = Math.atan2(x - g.x, d - g.d) - g.yaw;
        if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > .062) await look(x, d, g);
        await wait(Math.max(16, Math.min(98, (distance(g) - stop) * 88)));
      }
    } finally {
      await key('KeyW', false);
      if (run) await key('ShiftLeft', false);
    }
    await wait(200);
    const arrived = await state();
    // A delayed frame can carry the player past a waypoint. Walk back to
    // the same point using real inputs, with the same distance assertion.
    if (distance(arrived) > stop + .24 && retries && !arrived.freeze && !arrived.paused) {
      console.log('Walking back to waypoint', [x, d]);
      return go(x, d, stop, false, retries - 1);
    }
    assert(distance(arrived) <= stop + .24, 'Missed ' + [x, d] + ' at ' + JSON.stringify(arrived));
  };
  const walk = async (...points) => { for (const p of points) await go(...p); };
  const echo = async () => { await until('Ice.game.callLeft < .001'); await tap('KeyQ'); };
  const use = async expr => {
    await key('KeyE', true);
    try { await until(expr); } finally { await key('KeyE', false); }
  };
  const width = 1080, height = 660;
  await size(width, height);
  await nav();
  try {
    assert.equal(await js('document.querySelector("#start span").textContent'), 'Begin Journey');
    await click('#start'); await wait(1790); await mark('start');
    await echo(); await until('Ice.game.stage===1');
    await tap('KeyR'); await wait(690);
    await walk([4.3, 14, 1.21], [8.85, 29, 1.4], [5, 40, 1.61], [-3.74, 56, 2.23]);
    await wait(750); await until('Ice.game.near?.tag==="free"');
    await mark('rescue'); await use('Ice.game.stage===2');
    await wait(1040); await go(-8.05, 69.74, 1.39);
    for (let i = 0; i < 2; i++) {
      await until('Ice.game.encounter?.cta==="now"', 13000, 35);
      await wait(172);
      assert.match(await js('document.querySelector("#standFast").innerText'), /Raise torch/);
      await tap('KeyQ');
    }
    await until('Ice.game.guarded'); await wait(1610); await mark('safe');
    await walk([-2.3, 83], [-.3, 92], [-8, 107]); await until('Ice.game.stage===3');
    await echo(); await walk([-9, 118], [-10, 128]); await wait(860);
    await walk([5, 139], [10, 149]); await mark('lake');
    await echo(); await walk([-4, 163], [-6, 170, .96]);
    const [near, far] = await js('[Ice.calving.place(0,-3.52),Ice.calving.place(0,5.8)]');
    await go(near.x, near.d, .61, false); await look(far.x, far.d, await state());
    await key('ShiftLeft', true); await key('KeyW', true);
    await until('Ice.calving.local(Ice.game.x,Ice.game.d).along > -1.86', 4500, 13);
    await tap('Space');
    await until('Ice.calving.local(Ice.game.x,Ice.game.d).along > 2.9', 4600, 25);
    await key('KeyW', false); await key('ShiftLeft', false); await wait(310);
    await walk([5, 183], [7, 193], [4.8, 205]); await until('Ice.game.stage===4');
    await walk([10.3, 216], [14, 229], [10, 237], [1, 246], [-4.1, 258.5]);
    await look(-3.3, 274, await state()); await echo();
    // Read the rendered English order. Never consult the stored solution.
    const order = [];
    for (const ordinal of ['First', 'Second', 'Third']) {
      await until('document.querySelector("#line").innerText.startsWith("' + ordinal + ' · ")', 5300, 27);
      const label = await js('document.querySelector("#line").innerText.trim().split(" · ")[1]');
      const slot = ['Bird', 'Reindeer', 'Mammoth'].indexOf(label);
      assert(slot >= 0 && !order.includes(slot), 'Unexpected echo ' + label);
      order.push(slot);
      console.log(ordinal, label);
    }
    await until('!Ice.game.puzzle');
    for (const [index, slot] of order.entries()) {
      if (index) await go(-3.28, 263.44, 1.83);
      const [x, d] = [[4.2, 265], [-12.3, 264], [-3.3, 274.1]][slot];
      await go(x, d, 2.97); await until('Ice.game.near?.tag==="glyph" && Ice.game.near.obj.id===' + slot);
      if (!index) await mark('painting');
      await tap('KeyE'); await until('Ice.game.song.length===' + (index + 1));
    }
    await until('Ice.game.open===1 && !Ice.game.gateFlash && Ice.game.stage===5');
    const position = await state();
    if (position.x < -7) await go(-2, 269.8);
    if (position.d < 271) await go(1.29, 275.6);
    await walk([5.34, 283], [10, 291], [12.8, 303], [10.97, 313.57], [1.8, 326]);
    await echo(); await wait(415);
    for (const [index, x, d] of [[4, -9, 340], [5, -5, 366], [6, 10, 391]]) {
      if (index === 5) await go(-12.16, 351);
      if (index === 6) {
        await echo(); await until('Ice.game.leading'); await wait(1916); await mark('lead');
        for (const k of ['KeyR', 'ShiftLeft', 'KeyW']) await key(k, true);
        await until('Ice.dist(Ice.camps[6]) < 3.39', 31000);
        for (const k of ['KeyW', 'ShiftLeft', 'KeyR']) await key(k, false);
        await until('Ice.game.uncovered'); await wait(592);
      }
      if ((await state()).near !== 'fire') await go(x, d, 2.83);
      await until('Ice.game.near?.tag==="fire"');
      await use('Ice.game.fires.includes(' + index + ')');
      await wait(710);
    }
    await until('Ice.game.stage===6'); await mark('ridge');
    await walk([5.64, 404], [2.44, 415], [-2.63, 431], [-5, 441], [-1.1, 465, 7.54]);
    await wait(556); await until('Ice.game.near?.tag==="reunion" && Ice.dist(Ice.game.cub)<9');
    await echo(); await until('Ice.game.scene==="ending"');
    await until('Ice.ui.kind==="end" && Ice.game.codaT>1.5', 37500);
    await mark('reunion'); assert.equal((await state()).stage, 7);
    await click('#continue'); await wait(702);
    await tap('KeyM'); await click('#journeyMap'); await wait(472);
    await click('[data-camp="0"]'); await wait(970);
    await tap('Escape'); await click('#title'); await wait(581);
    await cmd('Page.reload', { ignoreCache: true }); await wait(1650); await until('window.Ice?.frameReady', 37500);
    await wait(590); await click('#start'); await wait(870);
    await until('Ice.game.won && Ice.game.stage===7 && Ice.game.d<47 && Ice.game.fires.length===3 && Ice.game.song.length===3');
    await until('Ice.audio.active && Ice.audio.errors.length===0');
    await mark('reloaded');
    console.log('Journey and reload passed in', Math.round((Date.now() - started) / 1000), 's');

    if (!process.argv.includes('--extras')) return;
    // Retrace the six short excursions from tools/relic-run.js, this time
    // using the live, unlocked camps and the current player's real save.
    const sites = [
      [-7.12, 24.34, 'Ochre Prints', []],
      [4.75, 78.7, 'Bent Stems', [[-4, 71]]],
      [-17, 150, 'Broken Tusk', [[-10, 127], [-14.38, 138]]],
      [5.34, 248.1, 'Bone Needle', [[11.6, 219], [14, 229], [10, 236]]],
      [-12.53, 372.01, 'Stone Flake', [[.3, 328], [-8, 339], [-12, 350], [-8.9, 361]]],
      [13, 448, 'Tiny Mammoth', [[-2, 429], [3, 440]]],
    ];
    for (const [index, [x, d, title, waypoints]] of sites.entries()) {
      await tap('KeyM'); await click('#journeyMap');
      await click('[data-camp="' + index + '"]'); await wait(1120);
      await tap('KeyM'); await click('[data-page="' + index + '"]'); await click('#pin');
      await until('Ice.game.pin===' + index); await wait(780);
      await walk(...waypoints); await go(x, d, 2.24, index !== 0);
      await until('Ice.game.near?.obj.id===' + index + ' && Ice.game.near.tag==="item"');
      await tap('KeyE'); await until('Ice.ui.kind==="journal" && Ice.game.found.includes(' + index + ')');
      assert.equal(await js('document.querySelector(".objectText h3").innerText'), title);
      console.log(index + 1, '·', title);
      if (index < sites.length - 1) await tap('Escape');
    }
    await wait(480); await shot('run-journal');
    await click('#viewSky'); await until('Ice.game.scene==="vision" && Ice.game.visionClock>7.5', 21000);
    await tap('KeyP'); await until('Ice.photo.active'); await wait(280); await shot('run-stars');
    const frozen = await js('Ice.game.visionClock');
    await wait(380); assert.equal(await js('Ice.game.visionClock'), frozen);
    await tap('Escape'); await until('Ice.ui.kind==="stars"', 27000);
    assert.equal(await js('document.querySelector("#inside h2").innerText'), 'Starlit Passage');
    await click('#keepStars'); await until('Ice.photo.active'); await click('#photoExit');
    await until('Ice.ui.kind==="stars"'); await click('#exitVision');
    await until('Ice.game.scene==="play" && Ice.game.found.length===6 && !Ice.game.paused');
    await tap('Escape'); await click('#title'); await wait(610);
    await click('#flightMenu'); await click('#takeWing');
    await key('Space', true);
    try {
      await until('Ice.flight.state.gate>=1');
      await tap('KeyD', 242); await until('Ice.flight.state.gate>=2'); await tap('KeyA', 242);
      await until('Ice.flight.state.gate>=4'); await shot('run-raven');
      await until('Ice.ui.kind==="landing"', 100000, 225);
    } finally { await key('Space', false); }
    await shot('run-landing');
    const best = await js('Ice.flight.best?.score');
    assert(best > 0);
    assert.equal(await js('Ice.flight.state.gate'), 26);
    assert.match(await js('document.querySelector("#inside").innerText'), /Feathers/);
    await click('#flyAgain'); await until('document.querySelector("#flightHelp").innerText==="Your best flight"');
    await tap('Escape'); await click('#flyExit'); await until('Ice.game.scene==="title"');
    assert.deepEqual(await js('(() => {const data=JSON.parse(Ice.records.pack());return [data.progress.found.length,data.flight.score,data.flight.line.length]})()'), [6, best, 467]);
    console.log('All relics, Starlit Passage, portrait, 26 flight gates, best-flight replay and return passed ·', best, 'pts');
  } catch (error) {
    console.error(await state()); await shot('run-error'); throw error;
  }
});
