import { chrome } from './chrome.mjs';
await chrome(async ({ js, nav, size, shot, wait, click, tap, until }) => {
  await size(1440,900); await nav();
  console.log(await js('[document.title, document.documentElement.lang, Ice.renderer.getContext().getParameter(7938)]'));
  await shot('desktop-menu');
  await click('#start');
  await wait(1700);
  await shot('desktop-start');
  await tap('KeyQ'); await until('Ice.game.stage===1');
  await wait(800); await shot('desktop-tracks');
  await tap('KeyP'); await wait(310); await shot('desktop-photo');
  await tap('Escape'); await tap('Escape'); await click('#setting'); await wait(160); await shot('desktop-settings');
});
