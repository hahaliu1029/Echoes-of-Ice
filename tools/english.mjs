// Run after node tools/build.mjs. Only the English release is written.
// All substitutions happen here, never in the player's browser.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import entries from './en/strings.mjs';

const url = path => new URL(path, import.meta.url);
const read = path => readFileSync(url(path), 'utf8');
const source = read('../冰原回响.html');
const han = /\p{Script=Han}/u;
const copy = new Map(entries);
if (copy.size !== entries.length) throw Error('Duplicate English translation key');
for (const [key, value] of entries) {
  if (!han.test(key) || !value || han.test(value) || /[\x22'<>\\\r\n]/.test(value)) {
    throw Error('Unsafe or incomplete English text for ' + JSON.stringify(key));
  }
}

// Disambiguate identical labels and adapt a few typographic details.
// Require exactly one match so upstream markup changes cannot fail silently.
let html = source;
function once(from, to) {
  const index = html.indexOf(from);
  if (index < 0 || html.indexOf(from, index + from.length) >= 0) {
    throw Error('Expected a single occurrence of ' + JSON.stringify(from));
  }
  html = html.slice(0, index) + to + html.slice(index + from.length);
}
once('<html lang="zh-CN">', '<html lang="en">');
once("false:'关闭'", "false:'Off'"); // The close button uses “Close”.
for (const [label, heading] of [
  ['PAUSED', '旅途暂歇'], ['OPTIONS', '游戏设置'], ['NEW JOURNEY', '新的旅程'],
  ['JOURNEY SAVE', '旅程存档'], ['RAVEN FLIGHT', '渡鸦飞越'],
]) {
  once('<small>' + label + '</small><h2>' + heading, '<small>ECHOES OF ICE</small><h2>' + heading);
}

// Both desktop (“Hold E to …”) and touch (“Hold to …”) share this prompt.
once(")+q.text):'';", ")+(q.time?'to ':'')+q.text):'';");

// Describe where a ring was missed, including diagonal misses.
once('f.offCourse=across+elevation', "f.offCourse=[elevation,across].filter(Boolean).join(' ')");
once("f.offCourse+' '+f.gap", "f.offCourse+' by '+f.gap");

// The keepsake is drawn directly on a 2560 × 1440 canvas, outside CSS.
once(`const song='"Songti SC", "STSong", "SimSun", serif'`, `const song='Georgia, "Times New Roman", serif'`);
once("'600 32px Georgia, serif',14,gold", "'600 45px Georgia, serif',14,gold");
once("'600 42px '+song,5,paper", "'600 40px '+song,1.2,paper");
once("'600 28px '+song,6.4,gold", "'600 28px '+song,2.4,gold");
once("'600 28px '+song,4.6,gold", "'600 28px '+song,2,gold");
once("'600 29px '+song,6.33,paper", "'600 22px '+song,1.6,paper");

// Match complete fragments only. For example, 上 is a flight direction,
// never a substring to replace inside a sentence. Skip the large asset lines.
const used = new Set();
const missing = new Set();
html = html.replace(/[^\r\n]+/g, line => !han.test(line) ? line :
  line.replace(/[^"'<>]+/g, key => {
    if (!han.test(key)) return key;
    if (!copy.has(key)) missing.add(key);
    used.add(key);
    return copy.get(key) ?? key;
  }));
const stale = [...copy.keys()].filter(key => !used.has(key));
if (missing.size || stale.length) {
  throw Error(JSON.stringify({ missing: [...missing], stale }, null, 2));
}
once('</style>', '\n' + read('en/layout.css') + '</style>');
if (han.test(html)) throw Error('Unexpected untranslated text in the English export');

// Parse the finished scripts without running any game code.
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
if (!scripts.length) throw Error('No inline scripts found. Run node tools/build.mjs first.');
const check = spawnSync(process.execPath, ['--check'], {
  input: scripts.join('\n;\n'), encoding: 'utf8',
});
if (check.status !== 0) throw check.error || Error(check.stderr);
const out = 'Echoes-of-Ice-en.html';
writeFileSync(url('../' + out), html);
console.log(out, (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB ·', used.size, 'translated strings');
